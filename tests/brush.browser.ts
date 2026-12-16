import {expect,test} from '@playwright/test'

test('one fast path stroke edits its three plots and undoes as one action',async({page})=>{
  await page.setViewportSize({width:1440,height:900})
  await page.goto('/#play')
  await expect(page.locator('canvas')).toHaveAttribute('data-keeper','165,124',{timeout:15000})
  await page.locator('#save').click()
  const meter=page.locator('.observatory-meter.smart')
  await expect(meter).toContainText('0 unsaved')
  await page.locator('[data-tool=path]').click()
  // The centers of logical plots 19–21 at the overview zoom.
  await page.mouse.move(507,384)
  await page.mouse.down()
  await page.mouse.move(789,384)
  await page.mouse.move(507,384)
  await page.mouse.up()
  await expect(meter).toContainText('3 unsaved')
  await page.locator('#undo-edit').click()
  await expect(meter).toContainText('0 unsaved')
  await expect(page.locator('#undo-edit')).toBeDisabled()
  await page.mouse.click(648,384,{button:'right'})
  await page.locator('#save').click()
  await expect(meter).toContainText('0 new · 64 reused')
})
