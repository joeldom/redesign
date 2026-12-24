<?php
/**
 * Contact endpoint — reviewable Bluehost PHP proof of concept.
 *
 * REPOSITORY WORKING COPY ONLY.
 * GitHub Pages does not execute PHP. Do not link a public form to this file
 * while it lives in the GitHub repository. Deploy a reviewed copy to the
 * Bluehost-hosted API subdomain's document root after configuring secrets.
 *
 * Intended frontend: https://joeldom.github.io/redesign/contact/
 * Intended endpoint (not yet confirmed): https://api.joeldombek.com/api/contact.php
 *
 * Private configuration must live OUTSIDE the public webroot:
 *   /home/CPANEL_USERNAME/private/contact-config.php
 *
 * Expected config keys:
 *   allowed_origin, recipient, from_email, from_name, smtp_host, smtp_port,
 *   smtp_encryption, smtp_username, smtp_password, token_secret,
 *   rate_limit_dir, phpmailer_autoload
 *
 * No message storage or database. This draft is not production-ready:
 * review token replay handling, rate limits, CORS, timing behavior, logging,
 * SMTP settings, PHP runtime compatibility and accessibility before deploy.
 */
declare(strict_types=1);

$config = require '/home/CPANEL_USERNAME/private/contact-config.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowedOrigin = (string) ($config['allowed_origin'] ?? 'https://joeldom.github.io');

function contactRespond(int $status, array $data): never {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_SLASHES);
    exit;
}

if ($origin !== $allowedOrigin) {
    contactRespond(403, ['ok' => false, 'error' => 'Request not allowed.']);
}

header('Access-Control-Allow-Origin: ' . $allowedOrigin);
header('Vary: Origin');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'] ?? '';

if ($method === 'GET') {
    // Short-lived signed challenge. Stateless token; replay resistance needs review.
    $issuedAt = time();
    $nonce = bin2hex(random_bytes(16));
    $payload = $issuedAt . '.' . $nonce;
    $signature = hash_hmac('sha256', $payload, (string) $config['token_secret']);

    contactRespond(200, [
        'ok' => true,
        'token' => $payload . '.' . $signature,
        'issuedAt' => $issuedAt
    ]);
}

if ($method !== 'POST') {
    header('Allow: GET, POST, OPTIONS');
    contactRespond(405, ['ok' => false, 'error' => 'Method not allowed.']);
}

$contentType = strtolower($_SERVER['CONTENT_TYPE'] ?? '');
if (!str_starts_with($contentType, 'application/json')) {
    contactRespond(415, ['ok' => false, 'error' => 'Unsupported request format.']);
}

$contentLength = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
if ($contentLength < 1 || $contentLength > 20000) {
    contactRespond(413, ['ok' => false, 'error' => 'Request too large.']);
}

$rawBody = file_get_contents('php://input');
$data = json_decode($rawBody ?: '', true);
if (!is_array($data)) {
    contactRespond(400, ['ok' => false, 'error' => 'Invalid request.']);
}

// Verify signed challenge and expiry.
$token = (string) ($data['token'] ?? '');
$tokenParts = explode('.', $token);
if (count($tokenParts) !== 3) {
    contactRespond(400, ['ok' => false, 'error' => 'Please refresh the form and try again.']);
}
[$issuedText, $nonce, $signature] = $tokenParts;
$issuedAt = ctype_digit($issuedText) ? (int) $issuedText : 0;
$tokenPayload = $issuedText . '.' . $nonce;
$expectedSignature = hash_hmac('sha256', $tokenPayload, (string) $config['token_secret']);

if (
    $issuedAt < 1 ||
    abs(time() - $issuedAt) > 900 ||
    !hash_equals($expectedSignature, $signature)
) {
    contactRespond(400, ['ok' => false, 'error' => 'Please refresh the form and try again.']);
}

// Honeypot: quietly discard likely automated submissions.
if (trim((string) ($data['website'] ?? '')) !== '') {
    contactRespond(200, ['ok' => true]);
}

// Timing is currently a prototype check. Revisit as a soft signal to avoid
// excluding autofill, fast typists, keyboard users or assistive technology.
$elapsedMs = filter_var($data['elapsedMs'] ?? null, FILTER_VALIDATE_INT);
if ($elapsedMs === false || $elapsedMs < 1500) {
    contactRespond(400, ['ok' => false, 'error' => 'Please review the form and try again.']);
}

$name = trim((string) ($data['name'] ?? ''));
$email = trim((string) ($data['email'] ?? ''));
$topic = trim((string) ($data['topic'] ?? 'General message'));
$message = trim((string) ($data['message'] ?? ''));

$allowedTopics = [
    'General message',
    'Project inquiry',
    'Design / UX',
    'Development',
    'Collaboration',
    'Hiring / opportunity',
    'Other'
];

if (
    $name === '' || mb_strlen($name) > 100 ||
    !filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 254 ||
    !in_array($topic, $allowedTopics, true) ||
    $message === '' || mb_strlen($message) > 10000
) {
    contactRespond(422, ['ok' => false, 'error' => 'Please check the form fields.']);
}

// Capture only a clean path from the expected GitHub Pages host.
$sourcePage = 'Not supplied / invalid';
$sourceParts = parse_url(trim((string) ($data['sourcePage'] ?? '')));
if (
    is_array($sourceParts) &&
    ($sourceParts['scheme'] ?? '') === 'https' &&
    strtolower($sourceParts['host'] ?? '') === 'joeldom.github.io' &&
    !isset($sourceParts['user']) &&
    !isset($sourceParts['pass'])
) {
    $sourcePage = 'https://joeldom.github.io' . ($sourceParts['path'] ?? '/');
}

// File-based rate limit stores hashed IP timestamps only, not message contents.
$rateLimitDir = (string) $config['rate_limit_dir'];
if (!is_dir($rateLimitDir) && !mkdir($rateLimitDir, 0700, true) && !is_dir($rateLimitDir)) {
    contactRespond(503, ['ok' => false, 'error' => 'Submission is temporarily unavailable.']);
}
$remoteAddress = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$rateKey = hash_hmac('sha256', $remoteAddress, (string) $config['token_secret']);
$rateFile = rtrim($rateLimitDir, '/') . '/' . $rateKey . '.json';
$rateHandle = fopen($rateFile, 'c+');

if ($rateHandle === false || !flock($rateHandle, LOCK_EX)) {
    contactRespond(503, ['ok' => false, 'error' => 'Submission is temporarily unavailable.']);
}
$recentTimes = json_decode(stream_get_contents($rateHandle) ?: '[]', true);
$recentTimes = is_array($recentTimes) ? $recentTimes : [];
$recentTimes = array_values(array_filter(
    $recentTimes,
    static fn($value) => is_int($value) && $value > time() - 3600
));

if (count($recentTimes) >= 5) {
    flock($rateHandle, LOCK_UN);
    fclose($rateHandle);
    contactRespond(429, ['ok' => false, 'error' => 'Please wait before sending another message.']);
}
$recentTimes[] = time();
rewind($rateHandle);
ftruncate($rateHandle, 0);
fwrite($rateHandle, json_encode($recentTimes));
fflush($rateHandle);
flock($rateHandle, LOCK_UN);
fclose($rateHandle);

// PHPMailer is installed outside the public webroot.
require (string) $config['phpmailer_autoload'];

$mail = new PHPMailer\PHPMailer\PHPMailer(true);

try {
    $mail->isSMTP();
    $mail->Host = (string) $config['smtp_host'];
    $mail->SMTPAuth = true;
    $mail->Username = (string) $config['smtp_username'];
    $mail->Password = (string) $config['smtp_password'];
    $mail->Port = (int) $config['smtp_port'];
    $mail->SMTPSecure = (string) $config['smtp_encryption'];
    $mail->CharSet = 'UTF-8';

    $mail->setFrom((string) $config['from_email'], (string) $config['from_name']);
    $mail->addAddress((string) $config['recipient']);
    $mail->addReplyTo($email, $name);
    $mail->isHTML(false);
    $mail->Subject = '[Website CONTACT] ' . str_replace(["\\r", "\\n"], '', $topic);
    $mail->Body =
        "Submission type: contact\n" .
        "Name: {$name}\n" .
        "Email: {$email}\n" .
        "Topic: {$topic}\n" .
        "Submitted from: {$sourcePage}\n\n" .
        "Message:\n{$message}\n";

    $mail->send();
    contactRespond(200, ['ok' => true, 'message' => 'Your message was accepted for sending.']);
} catch (Throwable $error) {
    // Keep SMTP details and credentials out of the response.
    error_log('Contact form delivery failed.');
    contactRespond(502, ['ok' => false, 'error' => 'Delivery is temporarily unavailable. Please try again later.']);
}
