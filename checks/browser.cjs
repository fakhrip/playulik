// Optional browser smoke test. The server and game have no package dependencies.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
async function main() {
  const srv = (await import('../server.mjs')).createRoomServer()
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || undefined,
    headless: true,
  })
  const errors = []
  try {
    await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve))
    const url = 'http://127.0.0.1:' + srv.address().port + '/'
    const page = async (width, height) => {
      const p = await browser.newPage({ viewport: { width, height } })
      p.on('pageerror', (err) => errors.push(err.message))
      p.setDefaultTimeout(8000)
      return p
    }
    async function checkStudio() {
      const p = await page(1280, 740)
      await p.goto(url + '#create')
      const draft = async () =>
        JSON.parse(await p.evaluate(() => localStorage.getItem('playulik.draft.v1')))
      await p.fill('#title', 'Our first game')
      await p.fill('#prompt', 'Try solving this!')
      await p.click('[data-correct="2"]')
      await p.click('#more')
      await p.fill('#answer3', '24')
      await p.click('#add')
      await p.fill('#prompt', 'Name a bird')
      await p.fill('#answer0', 'Duck')
      await p.fill('#answer1', 'Rock')
      await p.fill('#answer2', 'Meerkat')
      await p.click('[data-tab="Physics"]')
      await p.click('#ice')
      await p.selectOption('#controls', 'walk')

      await p.click('button[data-shape="paint"]')
      const r = await p.locator('#map').boundingBox()
      const xy = (x, y) => [
        r.x + (r.width * (32 + x * 24)) / 400,
        r.y + (r.height * (56 + y * 17)) / 238,
      ]
      await p.mouse.click(...xy(4, 3))
      await p.click('[data-ink="2"]')
      await p.click('[data-pixel="0"]')
      await p.selectOption('#effect', 'spring')

      await p.mouse.move(...xy(4, 3))
      await p.mouse.down()
      await p.mouse.move(...xy(4, 6), { steps: 7 })
      await p.mouse.up()
      assert.equal((await draft()).world.props.at(-1).y, 6)
      assert.equal((await draft()).world.props.at(-1).pixels[0], '3')
      await p.click('#undo')
      assert.equal((await draft()).world.props.at(-1).y, 3)
      await p.click('#preview')
      await p.waitForSelector('.board')
      assert.equal(await p.locator('.pick').count(), 0)
      assert.equal(await p.locator('.right').count(), 0)
      await p.click('#leave')
      await p.reload()
      assert.equal(await p.inputValue('#title'), 'Our first game')
      assert.equal(await p.inputValue('#prompt'), 'Try solving this!')
      await p.click('#menu')
      const downloadPromise = p.waitForEvent('download')
      await p.click('#download')
      const d = await downloadPromise
      assert.equal(d.suggestedFilename(), 'Our-first-game.json')
      const f = await d.path()
      await p.click('#menu')
      await p.click('#new')
      await p.click('#confirm')
      await p.click('#menu')
      await p.setInputFiles('#file', f)
      await p.click('#confirm')
      assert.equal(await p.inputValue('#title'), 'Our first game')
      console.log('edited, drag/undo, physics, preview, reload, export and import OK')
      const m = await page(360, 800)
      await m.goto(url + '#create')
      await m.click('#preview')
      await m.waitForSelector('.pick')
      assert.ok(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    }
    async function checkClassroom() {
      const host = await page(1280, 780),
        a = await page(390, 844),
        b = await page(1024, 768)
      await host.goto(url)
      await host.click('a.teacher')
      await host.click('#host')
      await host.waitForSelector('.code')
      const pin = await host.innerText('.code')
      assert.match(pin, /^\d{6}$/)
      await a.goto(url)
      await a.fill('#pin', pin)
      await a.click('#pinForm button')
      await a.click('[data-color="3"]')
      await a.fill('#name', 'Aria')
      await a.click('.nameForm .primary')
      await b.goto(url + '#join/' + pin)
      await b.fill('#name', 'Ben')
      await b.click('.nameForm .primary')
      await host.waitForSelector('.roster .player:nth-child(2)')

      await host.click('#start')
      await a.waitForSelector('.pick')
      await b.waitForSelector('.pick')
      assert.equal(await a.locator('.right').count(), 0)
      await a.click('.tag.star[data-id="star1"]')
      await b.click('[data-choice="0"]')
      await host.getByText('2 of 2 answered').waitFor()

      await host.click('#reveal')
      await a.waitForSelector('.right')

      await host.click('#next')
      await a.waitForSelector('#number')
      await a.reload()
      await a.waitForSelector('#number')
      const walk = async (p, x, y) => {
        const rect = await p.locator('#map').boundingBox()
        await p.mouse.click(
          rect.x + (rect.width * (32 + x * 24)) / 400,
          rect.y + (rect.height * (56 + y * 17)) / 238,
        )
        await p.waitForTimeout(850)
      }

      await walk(a, 5, 4)
      await walk(a, 7, 6)
      await walk(a, 5, 4)
      await walk(a, 9, 4)

      assert.equal(await a.innerText('#number'), '12')
      await walk(a, 7, 1)
      await a.getByText('Answer locked in!').waitFor()
      await host.click('#reveal')
      await host.click('#next')
      await a.waitForSelector('.pick')
      await b.waitForSelector('.pick')
      await a.click('[data-choice="2"]')
      await b.keyboard.press('3')
      await host.getByText('2 of 2 answered').waitFor()
      await host.click('#reveal')
      await host.click('#next')
      await host.waitForSelector('.scores')

      assert.match(await host.innerText('.scores'), /300 pts/)
      await host.click('#replay')
      await a.waitForSelector('.waiting')
      await host.reload()
      await host.waitForSelector('#start')
      assert.equal(await host.innerText('.code'), pin)
      await host.click('#exit')
      await host.click('#confirm')
      await host.waitForSelector('#host')
      await a.waitForSelector('#pin')
      console.log('Classroom flow passed')
    }
    await checkStudio()
    await checkClassroom()
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
    srv.close()
  }
}
main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
