import Lessons from '../page';
export default async function Page({params}:{params:Promise<{id:string}>}){
 const {id}=await params;
 return <Lessons searchParams={Promise.resolve({lesson:id})}/>;
}
