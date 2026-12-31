import Site,{pages} from '../Site'
export function getStaticPaths(){
 return {paths:Object.keys(pages).map(slug=>({params:{slug}})),fallback:false}
}
export function getStaticProps({params}){return {props:{slug:params.slug}}}
export default function Page({slug}){return <Site key={slug} slug={slug}/>}
