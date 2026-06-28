import { expect, test, type Page } from '@playwright/test';

const DRAFT_CODE = "print('draft test')";

async function seedDraftRecovery(page: Page) {
  await page.addInitScript((draftCode) => {
    localStorage.setItem(
      'pybuddy-lesson-drafts',
      JSON.stringify({
        state: {
          draftsByUser: {
            guest: [
              {
                lessonId: 'lesson_001',
                blocklyXml: '',
                pythonCode: draftCode,
                updatedAt: Date.now() - 60_000,
              },
            ],
          },
        },
        version: 0,
      })
    );
  }, DRAFT_CODE);
}

async function seedParentDashboard(page: Page) {
  await page.addInitScript(() => {
    const progress = {
      completedLessons: ['level_1:lesson_001', 'level_1:lesson_002', 'level_1:lesson_003'],
      lessonStars: {
        'level_1:lesson_001': 3,
        'level_1:lesson_002': 3,
        'level_1:lesson_003': 3,
      },
      currentLevel: 1,
      currentLesson: 4,
      streakDays: 1,
      totalStars: 9,
    };

    localStorage.setItem(
      'pybuddy-progress',
      JSON.stringify({
        state: {
          ...progress,
          activeUserId: 'guest',
          progressByUser: {
            guest: progress,
          },
        },
        version: 2,
      })
    );
  });
}

async function seedErrorNotebook(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem(
      'pybuddy-error-notebook',
      JSON.stringify({
        state: {
          errors: [
            {
              id: 'seeded-missing-print',
              lessonId: 'lesson_001',
              code: '',
              errorType: 'missing-token',
              message: '还差 print',
              timestamp: Date.now() - 60_000,
              count: 1,
            },
          ],
        },
        version: 0,
      })
    );
  });
}

test.describe('PyBuddy optimization smoke', () => {
  test('auto-save draft recovery banner appears after refresh', async ({ page }) => {
    await seedDraftRecovery(page);
    await page.goto('/learn/lesson_001');

    const codeInput = page.getByLabel('Python 代码输入区');
    await expect(page.getByText('发现上次没完成的代码')).toBeVisible();
    await expect(page.getByRole('button', { name: '恢复' })).toBeVisible();

    await page.getByRole('button', { name: '恢复' }).click();
    await expect(codeInput).toHaveValue(DRAFT_CODE);
  });

  test('smart hint button reveals incremental hints', async ({ page }) => {
    await page.goto('/learn/lesson_001');

    await page.getByLabel('Python 代码输入区').fill('hello');

    await page.getByRole('button', { name: '运行 Python 代码' }).click();
    await expect(page.getByText('代码还没有跑通，先看错误提示，再试一次。')).toBeVisible();

    const smartHint = page.getByText(/智能提示/).filter({ visible: true });
    await expect(smartHint).toBeVisible();

    const moreSpecificButton = page.getByRole('button', { name: '再具体一点' });
    if (await moreSpecificButton.count() > 0) {
      await moreSpecificButton.click();
      await expect(smartHint).toBeVisible();
    }
  });

  test('parent dashboard renders skill radar chart', async ({ page }) => {
    await seedParentDashboard(page);
    await page.goto('/parent');

    await expect(page.getByRole('heading', { name: 'Python 技能雷达图' })).toBeVisible();
    await expect(page.getByLabel('Python 技能雷达图')).toBeVisible();
  });

  test('parent dashboard shows error notebook after failed lesson', async ({ page }) => {
    await seedErrorNotebook(page);
    await page.goto('/parent');
    await expect(page.getByRole('heading', { name: '错题本' })).toBeVisible();
    await expect(page.getByText('还差 print')).toBeVisible();
  });

  test('offline indicator banner shows when navigator goes offline', async ({ page }) => {
    await page.goto('/map');

    await page.evaluate(() => {
      Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
      window.dispatchEvent(new Event('offline'));
    });

    const offlineBanner = page.getByText("You're offline — keep learning! ✅");
    await expect(offlineBanner).toBeVisible();

    await page.evaluate(() => {
      Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
      window.dispatchEvent(new Event('online'));
    });

    await expect(offlineBanner).toBeHidden();
  });

  test('service worker registration shows offline-ready toast', async ({ page }) => {
    await page.goto('/map');

    const toast = page.getByText(/离线就绪|Ready for offline/i);
    await expect(toast).toBeVisible({ timeout: 15_000 });
  });

  test('Level 3 map renders Level 3 zone labels', async ({ page }) => {
    await page.goto('/map?level=3');

    await expect(page.getByText('Python 魔法岛')).toBeVisible();
    await expect(page.getByText(/Zone 1: while循环/)).toBeVisible();
  });

  test('Level 3 lesson page renders without falling back to Level 1', async ({ page }) => {
    await page.goto('/learn/level-3/lesson_001');

    await expect(page.getByText('Level 3: while 循环入门')).toBeVisible();
  });
});
