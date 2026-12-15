import { test,expect } from '@playwright/test'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve,sep,extname } from 'node:path'

test('production assets and working save load under a nested static URL',async({page})=>{
  const root=resolve('dist')
  const mime: Record<string,string>={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png',
    '.svg':'image/svg+xml','.woff':'font/woff','.woff2':'font/woff2'}
  const server=createServer(async(req,res)=>{
    const prefix='/preview/games/savepoint/'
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
    await page.goto('http://127.0.0.1:'+address.port+'/preview/games/savepoint/#play')
    await page.getByRole('button',{name:'Save World'}).click()
    await expect(page.getByRole('status')).toHaveText('Memory A saved to both vaults.')
    await expect(page.locator('#local-status')).toHaveAttribute('data-state','saved')
    expect(failed).toEqual([])
  } finally {
    server.closeAllConnections()
    await new Promise<void>(resolve=>server.close(()=>resolve()))
  }
})
