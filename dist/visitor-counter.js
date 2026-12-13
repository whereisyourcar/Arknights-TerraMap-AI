const counter=document.querySelector('#visitor-counter');
if(counter){
 try{
  const response=await fetch('api/visits',{method:'POST',credentials:'same-origin'});
  if(!response.ok)throw Error('Unavailable');
  const data=await response.json();
  if(!Number.isSafeInteger(data.visitors)||!Number.isSafeInteger(data.visits))throw Error('Invalid counts');
  counter.textContent=`访客 ${data.visitors.toLocaleString('zh-CN')} · 访问 ${data.visits.toLocaleString('zh-CN')}`;
  counter.title='访客按匿名浏览器标识统计。30分钟内的连续浏览合计为一次访问。';
 }catch{counter.textContent='访问统计稍后更新';}
}
