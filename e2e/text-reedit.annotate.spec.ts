import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

const sample = path.resolve('test-data/sample-small.pdf')

async function createText(page: Page, x: number, y: number, text: string): Promise<string> {
  const before = await page.evaluate(() => window.__karu!.getEditableAnnotations(0).map((item) => item.id))
  const layer = page.getByTestId('annotation-layer-0')
  await page.getByRole('button', { name: '文字', exact: true }).click()
  await layer.click({ position: { x, y } })
  await page.getByTestId('text-editor').fill(text)
  await page.keyboard.press('Control+Enter')
  const created = await page.evaluate((ids) => window.__karu!.getEditableAnnotations(0).find((item) => !ids.includes(item.id) && item.kind === 'freetext')?.id ?? '', before)
  expect(created).not.toBe('')
  return created
}

test('文字の再編集中は元の文字と箱を隠し、確定すると新しい文字を表示する', async ({ page }) => {
  await page.goto('/karu-pdf/?test=1')
  await page.getByTestId('file-input').setInputFiles(sample)
  await expect(page.getByText('1 / 5')).toBeVisible()
  const layer = page.getByTestId('annotation-layer-0')
  await expect(layer).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.__karu?.getEditableAnnotations(0).length ?? -1)).toBeGreaterThanOrEqual(0)

  const id = await createText(page, 180, 180, 'aaaa')
  const annotation = layer.locator(`g[data-annotation-id="${id}"]`)
  const text = annotation.locator('.annotation-text')
  const box = annotation.locator('.annotation-text-box')
  const editor = page.getByTestId('text-editor')
  await expect(editor).toBeHidden()
  await expect(text).toHaveText('aaaa')
  await expect(box).toHaveCount(1)

  await page.getByRole('button', { name: '選択', exact: true }).click()
  await annotation.locator('.annotation-hit').dblclick()
  await expect(editor).toBeVisible()
  await expect(editor).toHaveValue('aaaa')
  await expect(text).toHaveCount(0)
  await expect(box).toHaveCount(0)

  await editor.fill('bbbb')
  await editor.press('Control+Enter')
  await expect(editor).toBeHidden()
  await expect(text).toHaveText('bbbb')
  await expect(box).toHaveCount(1)
  await expect(layer.locator('.annotation-text').filter({ hasText: 'aaaa' })).toHaveCount(0)
})
