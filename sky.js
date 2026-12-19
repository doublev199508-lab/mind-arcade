function sprite(c,x,y,rows,color){
 c.fillStyle=color
 rows.forEach((r,i)=>[...r].forEach((v,j)=>{if(v==='1')c.fillRect(x+j,y+i,1,1)}))
}
const alien=['0010000000100','0001000001000','0011111111100','0111111111110','1110011100111','1110011100111','1111111111111','1011111111101','1010000000101','0001100011000']
sprite(document.querySelector('#logo').getContext('2d'),0,0,alien,'#57f4c4')
function landscape(){
 const el=document.querySelector('#sky'),c=el.getContext('2d')
 let p=innerWidth<700?3:4,w=el.width=Math.ceil(innerWidth/p),h=el.height=Math.ceil(innerHeight/p)
 let seed=987,rand=()=> (seed=seed*16807%2147483647)/2147483647
 function rect(x,y,a,b,col){c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),a,b)}
 for(let i=0;i<w*h/255;i++){
 let x=rand()*w,y=rand()*h,col=rand()>.8?'#59cbbd':'#a8cfff'
 c.globalAlpha=.16+rand()*.55
 if(i%16===0){rect(x-1,y,3,1,col);rect(x,y-1,1,3,col)}
 else rect(x,y,.65,.65,col)
 }
 c.globalAlpha=1
 let mx=Math.round(w*.156),my=Math.round(h*.22),r=w<220?6:11
 for(let x=-r;x<=r;x++)for(let y=-r;y<=r;y++)if(x*x+y*y<=r*r&&(x-r*.48)**2+(y+r*.38)**2>r*r*.86)rect(mx+x,my+y,1,1,y>r*.64?'#ffbf67':'#ffe495')
 for(let [x,y] of [[.8,.17],[.88,.37],[.08,.61],[.24,.09]]){
 for(let i=0;i<15;i++){c.globalAlpha=1-i/15;rect(w*x+i,h*y-i*.56,1,1,i?'#5380aa':'#b8edff')}
 }
 c.globalAlpha=1
 for(let [X,Y,L] of [[.085,.28,34],[.83,.27,42],[.98,.54,30],[.025,.49,25],[.21,.74,25]]){
 let x=w*X,y=h*Y
 for(let i=-L;i<L;i++){let b=Math.max(0,Math.round((1-Math.abs(i/L))*6+Math.sin(i*.28)*1.4))
 rect(x+i,y-b,1,b,'#192e50');if(b>1)rect(x+i,y-b,1,1,'#244066')}
 }
 for(let k=0;k<4;k++){
 let noise=0
 for(let x=0;x<w;x++){
 let a=x/w,d=Math.abs(a-.5)*2
 noise=noise*.93+rand()*1.7-.85
 let y=h*(.89+.048*k-d*(.24-k*.04)+.047*Math.sin(a*19+k*4)+.024*Math.sin(a*43+k))+noise
 let col=['#203d61','#142d4b','#0c2138','#060f20'][k]
 rect(x,y,1,h,col)
 if(!k)rect(x,y,1,1,'#315577')
 if(k>=2&&rand()<.32){
 let s=Math.floor((3+rand()*h*.12)*(d+.19))
 for(let j=0;j<s;j++){let b=Math.floor(j*.2*(.6+.4*(j%5)/4));rect(x-b,y-s+j,b*2+1,1,col)}
 }
 }}
}
onresize=landscape;landscape()
