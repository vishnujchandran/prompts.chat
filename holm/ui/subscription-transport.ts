import {memberHeaders} from './private-io';
export async function subscriptionFetch(url:string,init:RequestInit){
 const response=await fetch(url,{...init,headers:memberHeaders(),cache:'no-store',referrerPolicy:'strict-origin'});
 if(response.ok){const state=await response.clone().json();window.dispatchEvent(new CustomEvent('category-count',{detail:{id:url.split('/')[3],count:state.count}}));}
 return response;
}
