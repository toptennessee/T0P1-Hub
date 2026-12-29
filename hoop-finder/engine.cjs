(function(root){'use strict';
function evaluate(data,q){
 if(!data.machines.includes(q.model))return {matches:[],review:[],excluded:[],unknown:true};
 const matches=[],review=[],excluded=[];
 for(const p of data.products){
  let issues=[],unknown=[],notes=[];
  if(!p.models.includes(q.model)){excluded.push({p,reasons:['No documented model match in this catalog']});continue}
  if(p.conditional)unknown.push('Confirm the exact product variant');
  if(q.type!=='any'&&p.type!==q.type)issues.push('Different hoop type');
  if(q.width>0||q.height>0){
    if(!((p.width>=q.width&&p.height>=q.height)||(q.rotate&&p.height>=q.width&&p.width>=q.height)))issues.push('Listed nominal hoop dimensions are too small');
    else notes.push('Nominal dimensions meet request; confirm usable design area and orientation');
  }
  if(q.budget>0){if(p.price===null)unknown.push('Exact variant price unknown');else if(p.price>q.budget)issues.push('Observed price exceeds budget');}
  if(q.thickness>0){if(p.maxThickness===null)unknown.push('No documented numeric material-thickness limit');else if(p.maxThickness<q.thickness)issues.push('Requested thickness exceeds stated limit');}
  if(q.heavy){if(p.heavy===true)notes.push('Manufacturer lists heavy fabrics among intended uses');else unknown.push('Heavy-material suitability not established for this request');}
  if(q.availability){if(p.availability==='reported out of stock')issues.push('Source reported out of stock');else unknown.push('Live stock not independently verified');}
  const obj={p,reasons:issues,unknown,notes,source:p.sources?.[q.model]||p.link};
  if(issues.length)excluded.push(obj);else if(unknown.length)review.push(obj);else matches.push(obj);
 }
 const sort=(a,b)=>(a.p.price??Infinity)-(b.p.price??Infinity);matches.sort(sort);review.sort(sort);return{matches,review,excluded,unknown:false};
}
const api={evaluate};if(typeof module!=='undefined')module.exports=api;else root.HoopFinder=api;})(typeof globalThis!=='undefined'?globalThis:this);
