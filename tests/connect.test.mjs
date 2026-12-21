import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {connectIntent,connectChannel,PLAY_CONNECT} from '../public/connect.js'

const file = path => fileURLToPath(new URL('../' + path, import.meta.url))
const read = path => readFileSync(file(path), 'utf8')
const manifest = read('android/AndroidManifest.xml')
const web = read('public/main.js')
const apk = file('public/Fort.Schritt-Connect.apk')
const member = name => execFileSync('unzip', ['-p', apk, name])

test('Web-App und installierbarer Android-Helfer verwenden dieselbe Version und denselben Aufruf', () => {
  const version = manifest.match(/android:versionName="([^"]+)"/)[1]
  const pkg = manifest.match(/package="([^"]+)"/)[1]
  const [,scheme,host] = manifest.slice(manifest.indexOf('<activity ')).match(/android:scheme="([^"]+)"\s+android:host="([^"]+)"/)
  const packaged = member('AndroidManifest.xml').toString('utf16le')
  for (const id of [pkg,version,scheme,host,'android.intent.action.MAIN','android.intent.category.LAUNCHER']) {
    assert.ok(packaged.includes(id), 'Fehlender Manifest-Eintrag in der APK, ' + id)
  }
  assert.ok(web.includes('/Fort.Schritt-Connect.apk?v=' + version))
  const intent=connectIntent(null,'sample','day','&day=2026-12-21','https://fortschritt.endruuu.chatgpt.site')
  assert.ok(intent.includes('intent://' + host + '/'))
  assert.ok(intent.includes('scheme=' + scheme + ';package=' + pkg + ';'))
  assert.ok(!packaged.includes('android.permission.INTERNET'))
  assert.ok(!packaged.includes('android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND'))
  assert.ok(!packaged.includes('android.permission.QUERY_ALL_PACKAGES'))
  const root = read('android/src/PwaLauncher.java').match(/String ROOT = "([^"]+)"/)[1]
  assert.equal(new URL(root).pathname, JSON.parse(read('public/manifest.webmanifest')).start_url)
  assert.ok(manifest.split('</queries>')[0].includes('android:host="' + new URL(root).host + '"'))
  assert.ok(packaged.includes(new URL(root).host))
})

test('Der Connect-Start setzt die Systemleisten über das Theme und öffnet die Ansicht', () => {
  const dex = member('classes.dex').toString('latin1')
  assert.ok(dex.includes('Lat/fortschritt/connect/MainActivity;'))
  assert.ok(dex.includes('setContentView'))
  assert.match(manifest,/android:theme="@style\/ConnectTheme"/)
  assert.match(read('android/res/values/styles.xml'),/android:windowLightStatusBar/)
  const onCreate = read('android/src/MainActivity.java').split('void onCreate(')[1]
  const beforeLayout = onCreate.split('setContentView(')[0]
  assert.doesNotMatch(beforeLayout,/getInsetsController\s*\(/)
})

test('Connect enthält das schattierte Symbol, die PWA bleibt beim türkisen Symbol', async () => {
  const {default: sharp} = await import('sharp')
  const icon = member('res/drawable/appicon.png')
  const blue = await sharp(icon).resize(48,48).raw().toBuffer()
  const teal = await sharp(file('public/icon-192.png')).resize(48,48).raw().toBuffer()
  const reference = await sharp(file('android/res/drawable/appicon.png')).resize(48,48).raw().toBuffer()
  assert.ok(blue.equals(reference))
  assert.ok(!teal.equals(blue))
})

test('Play and sideload select only their own packages without modifying the history request',()=>{
  const base='https://fortschritt.endruuu.chatgpt.site'
  const play=connectIntent('play','sample','choose','&from=2026-12-01&to=2026-12-21',base)
  assert.equal(PLAY_CONNECT,'at.andrew.fortschritt.connect.play')
  assert.match(play,/^intent:\/\/read\/sample\?history=choose&from=2026-12-01&to=2026-12-21#Intent;scheme=fortschritt-hc;package=at\.andrew\.fortschritt\.connect\.play;/)
  assert.equal(connectChannel('unknown'),'sideload')
  assert.match(connectIntent('evil;package=org.other','sample','all','',base),/;package=at\.fortschritt\.connect;/)
  assert.match(web,/hash==='health-play'.*write\('hcChannel','play'\)/)
  assert.match(read('public/sw.js'),/\/connect\.js/)
})
