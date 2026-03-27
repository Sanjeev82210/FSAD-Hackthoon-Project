
import { chromium } from 'playwright';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('http://localhost:8081/');
  await page.waitForTimeout(1000);
  const html = await page.content();
  console.log(html);
  await browser.close();
})();

