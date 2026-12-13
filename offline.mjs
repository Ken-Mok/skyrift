import {readFileSync,writeFileSync} from 'node:fs'
const read=path=>readFileSync('dist/'+path,'utf8')
let html=read('index.html')
const script=html.match(/<script [^>]*src="\/([^"]+)"[^>]*><\/script>/)
const style=html.match(/<link rel="stylesheet" [^>]*href="\/([^"]+)"[^>]*>/)
const css=read(style[1]).replace(/url\(\/?([^)]*)\)/g,(_,path)=>{
 const type=path.endsWith('.png')?'image/png':'font/'+path.split('.').pop()
 return 'url(data:'+type+';base64,'+readFileSync('dist/'+path).toString('base64')+')'
})
html=html.replace(script[0],'').replace(style[0],()=>'<style>'+css+'</style>').replace('</body>',()=>'<script type="module">'+read(script[1]).replaceAll('</script','<\\/script')+'</script></body>')
writeFileSync('SKYRIFT.html',html+'\n<!--'+read('THIRD-PARTY.txt')+'-->')
