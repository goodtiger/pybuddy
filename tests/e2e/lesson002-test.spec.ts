import { expect, test } from '@playwright/test';

test('level 2 lesson 2 completes with default block code', async ({ page }) => {
  await page.goto('/learn/level-2/lesson_002');
  
  await expect(page.getByRole('heading', { name: '晴天还是雨天' })).toBeVisible();
  
  // Click "填入示例" to load expected code
  await page.getByRole('button', { name: '填入示例' }).click();
  
  // Verify the code was loaded
  await expect(page.getByLabel('Python 代码输入区')).toContainText("weather = '晴天'");
  
  // Run the code
  await page.getByRole('button', { name: '运行 Python 代码' }).click();
  
  // Check output contains expected text
  await expect(page.locator('pre').filter({ hasText: '去画太阳' }).first()).toBeVisible();
  
  await expect(page.getByRole('button', { name: '完成这课' })).toBeVisible();
});
