(function(){
"use strict";
const DATA_URL="/redesign/sandbox/wrapped/data/2026.json";
const months=["January","February","March","April","May","June","July","August","September","October","November","December"];
const palette=["#8ea6ff","#ff8b68","#c49aff","#7fd1bd","#e8c76a","#e98ab4","#82b6e8","#a9bd8c","#d5a0ff","#e0a17c","#8bd0e5","#c4c9d4","#f0a4a4"];
const fmt=n=>new Intl.NumberFormat("en-US").format(n);
function chartOptions(){return{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{backgroundColor:"#202630",titleColor:"#fff",bodyColor:"#d9deea",padding:11,displayColors:false}},scales:{x:{grid:{display:false},ticks:{color:"#7f8998",font:{size:10}}},y:{beginAtZero:true,grid:{color:"rgba(160,170,190,.12)"},ticks:{color:"#7f8998",precision:0,font:{size:10}}}}};}
function render(data){
 const timeline=Array.isArray(data.timeline)?data.timeline:[];
 const counts=months.map((_,i)=>timeline.filter(item=>Number(item.month)===i+1).length);
 const categoryMap=new Map();
 timeline.forEach(item=>{const key=item.category||"Uncategorized";categoryMap.set(key,(categoryMap.get(key)||0)+1);});
 const categories=[...categoryMap.entries()].sort((a,b)=>b[1]-a[1]);
 document.getElementById("v1-total").textContent=fmt(timeline.length)+" timeline entries";
 document.getElementById("monthly-total").textContent=fmt(timeline.length);
 document.getElementById("monthly-table").innerHTML=months.map((name,i)=>"<tr><td>"+name+"</td><td>"+fmt(counts[i])+"</td></tr>").join("");
 const maxCount=Math.max(...counts);
 const busiestIndex=counts.indexOf(maxCount);
 document.getElementById("busiest-month").textContent=maxCount?months[busiestIndex]+" · "+maxCount:"—";
 document.getElementById("top-category").textContent=categories[0]?categories[0][0]+" · "+categories[0][1]:"—";
 if(!window.Chart){document.querySelectorAll(".v1-chart-wrap").forEach(el=>el.textContent="Chart library unavailable. Use the monthly table below for exact counts.");return;}
 const common=chartOptions();
 new Chart(document.getElementById("monthly-line"),{type:"line",data:{labels:months,datasets:[{data:counts,borderColor:"#8ea6ff",backgroundColor:"rgba(142,166,255,.13)",fill:true,tension:.34,pointRadius:3,pointHoverRadius:5,pointBackgroundColor:"#8ea6ff",borderWidth:2}]},options:common});
 new Chart(document.getElementById("monthly-bar"),{type:"bar",data:{labels:months,datasets:[{data:counts,backgroundColor:"rgba(142,166,255,.72)",hoverBackgroundColor:"#b5c3ff",borderRadius:4,maxBarThickness:34}]},options:common});
 new Chart(document.getElementById("category-doughnut"),{type:"doughnut",data:{labels:categories.map(x=>x[0]),datasets:[{data:categories.map(x=>x[1]),backgroundColor:palette,borderColor:"#11151a",borderWidth:3,hoverOffset:5}]},options:{responsive:true,maintainAspectRatio:false,cutout:"68%",plugins:{legend:{display:false},tooltip:{backgroundColor:"#202630",titleColor:"#fff",bodyColor:"#d9deea",padding:11}}}});
 document.getElementById("category-legend").innerHTML=categories.map((entry,i)=>'<div class="v1-legend-item"><span><span aria-hidden="true" style="display:inline-block;width:7px;height:7px;border-radius:50%;background:'+palette[i%palette.length]+';margin-right:7px"></span>'+entry[0]+'</span><strong>'+fmt(entry[1])+'</strong></div>').join("");
}
fetch(DATA_URL,{cache:"no-store"}).then(response=>{if(!response.ok)throw new Error("Could not load timeline data");return response.json();}).then(render).catch(error=>{document.getElementById("v1-total").textContent="Timeline data unavailable";document.getElementById("monthly-table").innerHTML='<tr><td colspan="2">'+error.message+'</td></tr>';});
})();