import {canvas,box} from './pixel'

// Hand-pixelled pieces share an ankle pivot. Mirror only the profile poses.
const inks:Record<string,string>={
  k:'#301b26',b:'#602831',r:'#994432',a:'#da783c',o:'#ffb353',
  s:'#e18858',f:'#ffd19a',w:'#fff2c5',t:'#d2a06b',g:'#28624a',
  l:'#77b242',y:'#c7dc58',d:'#194668',c:'#2edaff',p:'#433547',
}
const fringe=[
 '.......kk..k','....kkkrrkkbk','..kkrraarrbrkk','..krroarrbbrrk',
 '.kkarbbrraarrbk','kbrbbrarrbrrbbk',
]
const front=[
 '.kbbkbrbksskbk','.kbskbkffffsbk','.ksfskfkffkfsk',
 '..ksffwkffkwk','...kssfffffsk','....kksssskk',
]
const side=[
 '.kbbbrbrrbssbk','.kbbbkbbssffk','.kbbksfkffkfsk',
 '..kbkssfwwkfk','...kbsfffffsk','....kksssskk',
]
const back=[
 '.kbrbbrbbbrbbk','.kbbrrbbbrbbbk','.kbbbbbrbbbbbk',
 '..kbbbbbbbbbk','...kbbbkbbbk','....kkbbbkk',
]
const scarf=[
 '...kgllyllggk','..dckgglllggkk','..cwckwgggwkglk','..dcktwfwfwkkgk',
]
const coat=[
 '..kktkwwwwwktk','..kskbtttttbsk','..kkkbbbobbkkk','....ktwwwttk',
]
const pack=['...kgooootgk','..ktoaaaaartk','..ktbrrrrbrtk','..kskrrdrrksk','..kkkrdcdrkkk','....krdwdrk','....kbbdbbk']
export function keeperSheet(){
  // The fifth row holds a blink for each direction, in the same order.
  const ctx=canvas(64,120)
  for(let row=0;row<4;row++) for(let pose=0;pose<5;pose++){
    ctx.save()
    const column=pose===4?row:pose
    ctx.translate(column*16+(row===1?16:0),pose===4?96:row*24)
    if(row===1) ctx.scale(-1,1)
    function stamp(lines:string[],top:number,left=0){
      lines.forEach((line,y)=>[...line].forEach((ink,x)=>{
        if(inks[ink]) box(ctx,inks[ink],x+left,y+top,1,1)
      }))
    }
    const stride=pose===1?1:pose===3?-1:0
    const lift=pose===2?-1:0
    const profile=row===1||row===2
    for(const foot of [-1,1]){
      const step=foot*stride
      const left=profile?6+step*3+foot:6+foot*2
      stamp(['kppk','kbrk','kaak','kkkk'],19+(step<0?-2:0),left)
      if(profile) stamp(['ak','kk'],step<0?19:21,left+3)
    }
    stamp([...fringe,...(row===3?back:row===0?front:side)],1+lift)
    if(pose===4&&row!==3) {
      stamp(['ff','bb'],9,10)
      if(row===0) stamp(['ff','bb'],9,6)
    }
    stamp(scarf,12+lift)
    stamp(coat,16+lift)
    if(stride) {
      const arm=profile?7-stride*3:stride===1?2:11
      stamp(['ktk','kwk','ksk','kkk'],15,arm)
    }
    if(row===3) stamp(pack,13+lift)
    else if(profile) stamp(['kark','kbbk','krrk','kark','kkbk'],14+lift,1)
    ctx.restore()
  }
  return ctx.canvas
}
