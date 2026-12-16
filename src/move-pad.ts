// Pointer capture keeps steering continuous when the thumb leaves the ring.
export function bindMovePad(pad:HTMLElement,steer:(x:number,y:number)=>void){
  let owner:number|undefined
  const knob=pad.querySelector('i')!
  function update(event:PointerEvent){
    if(event.pointerId!==owner) return
    const box=pad.getBoundingClientRect()
    const x=event.clientX-box.left-box.width/2
    const y=event.clientY-box.top-box.height/2
    const radius=box.width*.36
    const distance=Math.hypot(x,y)
    const amount=Math.max(0,Math.min(1,(distance/radius-.15)/.85))
    const factor=amount/Math.max(distance,1)
    knob.style.translate=x*factor*radius+'px '+y*factor*radius+'px'
    steer(x*factor,y*factor)
  }
  function reset(){
    owner=undefined
    knob.style.translate='0 0'
    steer(0,0)
  }
  pad.addEventListener('pointerdown',event=>{
    if(owner!==undefined) return
    owner=event.pointerId
    pad.setPointerCapture(owner)
    update(event)
  })
  pad.addEventListener('pointermove',update)
  pad.addEventListener('lostpointercapture',event=>{
    if(event.pointerId===owner) reset()
  })
  window.addEventListener('blur',reset)
  return reset
}
