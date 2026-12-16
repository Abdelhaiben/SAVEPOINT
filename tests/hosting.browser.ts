import { test,expect } from '@playwright/test'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve,sep,extname } from 'node:path'

for(const prefix of ['/','/SAVEPOINT/','/preview/games/savepoint/']) test('static assets and working save at '+prefix,async({page})=>{
  const root=resolve(process.env.SAVEPOINT_PACKAGE??'dist')
  const mime: Record<string,string>={'.mp3':'audio/mpeg','.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png',
    '.svg':'image/svg+xml','.woff':'font/woff','.woff2':'font/woff2'}
  const server=createServer(async(req,res)=>{

    const url=req.url?.split('?')[0]??''
    const file=resolve(root,url.slice(prefix.length)||'index.html')
    try {
      if (!url.startsWith(prefix)||!file.startsWith(root+sep)) throw new Error('Unavailable')
      const bytes=await readFile(file)
      res.setHeader('Content-Type',mime[extname(file)]??'application/octet-stream')
      res.end(bytes)
    } catch { res.writeHead(404).end() }
  })
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve))
  try {
    const address=server.address()
    if (!address||typeof address==='string') throw new Error('Invalid preview address')
    const failed:string[]=[]
    page.on('response',response=>{if(!response.ok()) failed.push(response.url())})
    await page.goto('http://127.0.0.1:'+address.port+prefix+'#play')
    await page.getByRole('button',{name:'Save World'}).click()
    await expect(page.getByRole('status')).toHaveText('Memory A saved to both vaults.')
    await expect(page.locator('#local-status')).toHaveAttribute('data-state','saved')
    await expect(page.locator('canvas')).toHaveAttribute('data-keeper','165,124',{timeout:15000})
    const resources=await page.evaluate(async()=>{
      await document.fonts.ready
      return Promise.all(['voice/01-welcome','music/home-again','sfx/grass-step'].map(async file=>{
        const response=await fetch('./audio/story/'+file+'.mp3')
        return response.ok && (await response.arrayBuffer()).byteLength>0
      }))
    })
    expect(resources).toEqual([true,true,true])
    expect(failed).toEqual([])
  } finally {
    server.closeAllConnections()
    await new Promise<void>(resolve=>server.close(()=>resolve()))
  }
})
