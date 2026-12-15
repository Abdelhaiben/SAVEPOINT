import {expect,test,type Page} from '@playwright/test'
import {mkdir} from 'node:fs/promises'

const shots='screenshots/world-redesign'
const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true})

async function inspectBaseline(page:Page) {
  await button(page,'Save World').click()
  await expect(page.getByRole('status')).toContainText('Memory A saved to both vaults')
  await button(page,'X-Ray').click()
  await page.getByLabel('Inspect block').selectOption({value:'19'})
  await expect(page.locator('.block-data')).toContainText('304–319')
  await expect(page.locator('#xray-counts')).toHaveText('New 64Reused 0Unavailable 0')
  const manifest=page.getByRole('button',{name:'Select A in Copy Vault'})
  await expect(manifest).toHaveAttribute('title',/^SHA-256 [a-f0-9]{64}$/)
  await expect(page.getByRole('status')).toBeHidden({timeout:6500})
  return {block:await page.locator('.block-data code').innerText(),world:await manifest.getAttribute('title')}
}

test('Blossom Harbor and Classic are selectable with identical logical worlds',async({page})=>{
  await mkdir(shots,{recursive:true})
  const errors:string[]=[]
  page.on('pageerror',error=>errors.push(error.message))
  await page.setViewportSize({width:1280,height:720})
  await page.goto('/#play')
  await expect(page.locator('#map-name')).toHaveText('Blossom Harbor')
  await expect(page.locator('canvas')).toHaveAttribute('data-keeper','165,124')
  await page.screenshot({path:shots+'/blossom-1280.png'})
  await page.setViewportSize({width:1440,height:900})
  await page.screenshot({path:shots+'/blossom-1440.png'})
  const blossomHash=await inspectBaseline(page)
  await page.screenshot({path:shots+'/blossom-xray-1440.png'})
  await page.setViewportSize({width:1280,height:720})
  await page.screenshot({path:shots+'/blossom-xray-1280.png'})
  await page.keyboard.press('Escape')
  await button(page,'Adventure menu').click()
  const maps=page.getByRole('group',{name:'Choose an environment'})
  await expect(maps.getByRole('radio',{name:'Blossom Harbor'})).toBeChecked()
  for(const img of await maps.locator('img').all()) await expect(img).toHaveAttribute('src',/^data:image\/png/)
  await page.screenshot({path:shots+'/map-picker-1280.png'})
  await maps.getByRole('radio',{name:'Classic Island'}).check()
  await button(page,'Adventure').click()
  await button(page,'Start island').click()
  await expect(page.locator('#map-name')).toHaveText('Classic Island')
  await expect(page.locator('#local-status')).toHaveAttribute('data-state','saved')
  await page.reload()
  await expect(page.locator('#map-name')).toHaveText('Classic Island')
  await expect(page.locator('canvas')).toHaveAttribute('data-keeper','165,124')
  await page.screenshot({path:shots+'/classic-1280.png'})
  expect(await inspectBaseline(page)).toEqual(blossomHash)
  await page.screenshot({path:shots+'/classic-xray-1280.png'})
  expect(errors).toEqual([])
})

test('snapshot previews wait for map art on a slow start',async({page})=>{
  let release=()=>{}
  const ready=new Promise<void>(resolve=>{release=resolve})
  await page.route('**/art/blossom/green-tree.png',async route=>{
    await ready
    await route.continue()
  })
  try {
    await page.goto('/#play',{waitUntil:'domcontentloaded'})
    await button(page,'Save World').click()
    await expect(page.getByRole('status')).toContainText('Memory A saved to both vaults')
    await button(page,'X-Ray').click()
    await expect(page.locator('#xray-counts')).toHaveText('New 64Reused 0Unavailable 0')
  } finally { release() }
  await expect(page.locator('[data-snapshot="A"] img')).toBeVisible()
})


