(() => {
'use strict';
const opts={
approve:'Approve the request as advertised',
conditions:'Approve only after the town publishes a project list and estimated costs',
oppose:'Do not approve this request',
unsure:'Undecided or need more information'
};
const $=id=>document.getElementById(id);
let state={}, ready=false;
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
 if(phase===4)html='<h2 id="flow-title" tabindex="-1">Your two votes</h2><div class="result"><p><strong>First vote:</strong> '+opts[state.before]+'</p><p><strong>Final vote:</strong> '+opts[state.after]+'</p></div><p>'+(state.before===state.after?'Your position stayed the same.':'Your position changed after reading the case.')+' This shows your result only, not a representative community opinion.</p><p>If you want the town to hear your view, use the public hearing in the official notice. Ratio does not submit it for you.</p>';
 $('screen').innerHTML=html;
 $('storage').textContent='Votes are stored with a random browser identifier. No name is requested. A keyed network-address hash helps limit abuse. This is a self-selected pilot, not a verified resident poll.';
 $('reset').hidden=true;
 if($('vote'))$('vote').addEventListener('submit',async ev=>{
   ev.preventDefault();const val=new FormData(ev.currentTarget).get('choice');if(!Object.hasOwn(opts,val))return;
   if(!ready)return;const button=ev.currentTarget.querySelector('button');button.disabled=true;
   try{const response=await fetch('/api/corydon/vote',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({round:phase===1?1:2,choice:val})});const result=await response.json();if(!response.ok)throw Error(result.error);state={...result,read:phase===3};render(true);}catch(e){$('storage').textContent=e.message||'Unable to save vote. Please try again.';button.disabled=false;}
 });
 if($('read'))$('read').onclick=()=>{state.read=true;render(true);};
 if($('back'))$('back').onclick=()=>{state.read=false;render(true);};
 if(phase===4){
 const status=document.createElement('p');status.className='small';status.setAttribute('role','status');$('screen').append(status);
 status.textContent='Loading community results…';
 fetch('/api/corydon/results',{cache:'no-store'}).then(async r=>{if(!r.ok)throw Error();return r.json();}).then(r=>{
 status.textContent=r.available? r.changed+' of '+r.completed+' completed ballots changed position. Self-selected responses; not representative.':'Community results will appear after ten completed ballots.';
 }).catch(()=>{status.textContent='Community results are temporarily unavailable.';});
 }
 if(focus)$('flow-title').focus();
}
fetch('/api/corydon/vote',{cache:'no-store'}).then(async r=>{if(!r.ok)throw Error('Voting temporarily unavailable');state=await r.json();ready=true;render();}).catch(()=>{$('screen').textContent='Voting temporarily unavailable. Reload to retry.';});
})();
