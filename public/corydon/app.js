(() => {
'use strict';
const opts={
approve:'Approve the request as advertised',
conditions:'Approve only after the town publishes a project list and estimated costs',
oppose:'Do not approve this request',
unsure:'Undecided or need more information'
};
const key='ratio-corydon-downtown-2026-12-v1';
const $=id=>document.getElementById(id);
let state={}, persisted=true;
try{
 const original=localStorage.getItem(key);
 const saved=JSON.parse(original||'{}')||{};
 if(Object.hasOwn(opts,saved.before)) state.before=saved.before;
 if(state.before&&Object.hasOwn(opts,saved.after)) state.after=saved.after;
 state.read=state.before&&saved.read===true;
}catch(e){persisted=false;}
function save(){
 try{localStorage.setItem(key,JSON.stringify(state));}
 catch(e){persisted=false;}
}
const briefs=[
 ['Approve now','Making funds available could let the town act when a useful project or matching opportunity is ready. An appropriation sets a spending limit; it does not itself award a contract.'],
 ['Approve with more detail','Publishing a project list, cost estimates and intended benefits first would let residents judge the tradeoffs. A delay could affect timing if there is a deadline, and the notice does not identify one.'],
 ['Do not approve this request','Residents may prefer to keep the money uncommitted or consider other eligible uses before allocating it downtown. The notice does not establish what alternatives are available or what the town would forgo.']
];
function ballot(round,submit){
 return '<form id="vote"><fieldset><legend>How should the town handle the $300,000 downtown request?</legend>'+
 Object.entries(opts).map(([id,name])=>'<label class="choice"><input type="radio" name="choice" value="'+id+'" required><span>'+name+'</span></label>').join('')+
 '</fieldset><button class="primary" type="submit">'+submit+'</button></form>';
}
function render(focus=false){
 const phase=state.after?4:state.read?3:state.before?2:1;
 for(let i=1;i<=3;i++)if(i===Math.min(phase,3))$('step'+i).setAttribute('aria-current','step');else $('step'+i).removeAttribute('aria-current');
 let html='';
 if(phase===1)html='<h2 id="flow-title" tabindex="-1">Round 1 · Where do you stand?</h2><p>Pick your position before reading the arguments.</p>'+ballot(1,'Record first vote');
 if(phase===2)html='<h2 id="flow-title" tabindex="-1">Read the case</h2><p>These are discussion prompts, not statements from the town or claims about how anyone will vote.</p>'+
 briefs.map(([title,copy])=>'<div class="argument"><h3>'+title+'</h3><p>'+copy+'</p></div>').join('')+
 '<p><strong>Still unknown:</strong> Which projects? What are the costs, selection criteria and timeline? What balance would remain in the fund?</p><p><a href="https://budgetnotices.in.gov/DownloadFile.aspx?file=Corydon-Additional-Appr_Notice_20261120_155927384.docx">Open the original spending notice ↗</a></p><button class="primary" id="read" type="button">Continue to Round 2</button>';
 if(phase===3)html='<h2 id="flow-title" tabindex="-1">Round 2 · Where do you stand now?</h2><p>You don’t have to change your position.</p>'+ballot(2,'Record final vote')+'<button class="link" id="back" type="button">Read the arguments again</button>';
 if(phase===4)html='<h2 id="flow-title" tabindex="-1">Your two votes</h2><div class="result"><p><strong>First vote:</strong> '+opts[state.before]+'</p><p><strong>Final vote:</strong> '+opts[state.after]+'</p></div><p>'+(state.before===state.after?'Your position stayed the same.':'Your position changed after reading the case.')+' This shows your result only, not community opinion.</p><p>If you want the town to hear your view, use the public hearing in the official notice. Ratio does not submit it for you.</p>';
 $('screen').innerHTML=html;
 $('storage').textContent=persisted?'Practice votes stay in this browser. Nothing is sent to Ratio or counted publicly.':'Browser storage is unavailable. Your practice votes stay in this tab until you close it.';
 $('reset').hidden=phase===1;
 if($('vote'))$('vote').addEventListener('submit',ev=>{
   ev.preventDefault();const val=new FormData(ev.currentTarget).get('choice');if(!Object.hasOwn(opts,val))return;
   if(phase===1)state.before=val;else if(phase===3)state.after=val;
   save();render(true);
 });
 if($('read'))$('read').onclick=()=>{state.read=true;save();render(true);};
 if($('back'))$('back').onclick=()=>{state.read=false;save();render(true);};
 if(focus)$('flow-title').focus();
}
$('reset').onclick=()=>{if(confirm('Clear both practice votes in this browser?')){state={};save();render(true);}};
render();
})();
