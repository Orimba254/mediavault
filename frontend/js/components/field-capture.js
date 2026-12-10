// Mobile field capture form. Edit here to change the field order or input labels.
import { el, button } from '../core/dom.js';
import { config } from '../core/config.js';
export function fieldCapture(ctx, save) {
  const taxonomy=ctx.data.taxonomy;
  const field=(label,node)=>el('label',{class:'field field-capture__label'},el('span',{},label),node);
  const choice=(name,values)=>el('select',{name,required:true},el('option',{value:''},'Select…'),values.map(v=>el('option',{value:v},v)));
  const title=el('input',{name:'title',required:true,maxlength:120,placeholder:'Fictional submission title'});
  const programme=choice('programme',taxonomy.programmes);
  programme.value=taxonomy.programmes[0]||'';
  const county=choice('county',taxonomy.counties);
  const theme=choice('thematicArea',taxonomy.thematicAreas);
  const intervention=choice('intervention',taxonomy.interventions);
  const file=el('input',{type:'file',accept:'image/jpeg,image/png,image/webp',name:'photo','aria-describedby':'field-file-help'});
  const camera=el('input',{type:'file',accept:'image/jpeg,image/png,image/webp',capture:'environment',name:'camera','aria-describedby':'field-file-help'});
  const placeholder=el('input',{type:'checkbox',name:'placeholder',checked:true});
  const consent=el('select',{name:'consent'},[['unknown','Unknown'],['pending','Pending / not yet confirmed'],['reported-recorded','Reported recorded (unverified)']].map(([v,l])=>el('option',{value:v},l)));
  const evidence=el('input',{name:'evidence',maxlength:120,placeholder:'Fictional reference only'});
  const notes=el('textarea',{name:'notes',maxlength:600,rows:3,placeholder:'Optional fictional field notes'});
  const ack=el('input',{type:'checkbox',required:true});
  const submit=button('Save to offline queue','primary');submit.type='submit';
  const feedback=el('p',{class:'field-capture__feedback',role:'status','aria-live':'polite'});
  const form=el('form',{class:'field-capture'},el('div',{class:'field-capture__step'},el('span',{class:'field-capture__number'},'01'),el('h3',{},'Capture or select test media')),
    el('p',{id:'field-file-help',class:'small muted'},`JPEG, PNG or WebP, up to ${config.fieldMaxMiB} MiB. Use a neutral test image only; no actual community photographs.`),
    field('Choose an image',file),field('Open rear camera (supported phones)',camera),el('label',{class:'field-capture__check'},placeholder,'Use fictional placeholder instead'),
    el('div',{class:'field-capture__step'},el('span',{class:'field-capture__number'},'02'),el('h3',{},'Document the context')),field('Title',title),el('div',{class:'field-capture__grid'},field('Program',programme),field('County',county),field('Thematic area',theme),field('Intervention',intervention)),field('Field notes',notes),
    el('div',{class:'field-capture__step'},el('span',{class:'field-capture__number'},'03'),el('h3',{},'Report consent')),field('Reported consent status',consent),field('Fictional consent evidence reference',evidence),el('p',{class:'small muted'},'Reported consent never grants approval. Every submission remains pending review and outside the Library.'),el('label',{class:'field-capture__check'},ack,'I confirm that this is non-sensitive fictional test media, not real community documentation.'),submit,feedback);
  file.addEventListener('change',()=>{if(file.files.length){camera.value='';placeholder.checked=false;}});
  camera.addEventListener('change',()=>{if(camera.files.length){file.value='';placeholder.checked=false;}});
  placeholder.addEventListener('change',()=>{if(placeholder.checked){file.value='';camera.value='';}});
  form.addEventListener('submit',async event=>{
    event.preventDefault();submit.disabled=true;feedback.textContent='Saving to this device…';
    try {
      await save({title:title.value,programme:programme.value,county:county.value,thematicArea:theme.value,intervention:intervention.value,notes:notes.value,consentStatus:consent.value,consentEvidenceReference:evidence.value,file:placeholder.checked?null:(file.files[0]||camera.files[0]),usePlaceholder:placeholder.checked,demoAcknowledged:ack.checked});
      form.reset();programme.value=taxonomy.programmes[0]||'';feedback.textContent='Saved to this device. Not uploaded or published.';
    } catch(error){feedback.textContent=error.message;} finally{submit.disabled=false;}
  });
  return form;
}
