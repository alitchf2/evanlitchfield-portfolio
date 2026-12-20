import { describe, expect, it } from 'vitest'
import {
  buildRelease, checkFolder, findGameRoot, stageFromPackagedHtml, stageFromProject,
} from './game-release.mjs'

const twconfig = (json) => ({
  text: `Configuration for https://turbowarp.org/\nDon't edit this by hand.\n${json} // _twconfig_`,
})
const project = (comments) => ({
  targets: [{ isStage: false, comments: {} }, { isStage: true, comments }],
})

describe('stageFromProject', () => {
  it('reads a TurboWarp custom stage size', () => {
    const comments = { a: { text: 'a note' }, b: twconfig('{"framerate":60,"width":640,"height":360}') }
    expect(stageFromProject(project(comments))).toEqual({ width: 640, height: 360 })
  })

  it("uses Scratch's 480 x 360 without a TurboWarp setting", () => {
    expect(stageFromProject(project({}))).toEqual({ width: 480, height: 360 })
    expect(stageFromProject(project({ b: twconfig('{"framerate":60}') }))).toEqual({ width: 480, height: 360 })
    expect(stageFromProject({})).toEqual({ width: 480, height: 360 })
  })

  it('ignores a damaged or nonsensical setting', () => {
    expect(stageFromProject(project({ b: twconfig('{"width":640,') }))).toEqual({ width: 480, height: 360 })
    expect(stageFromProject(project({ b: twconfig('{"width":-1,"height":360}') }))).toEqual({
      width: 480,
      height: 360,
    })
  })
})

describe('stageFromPackagedHtml', () => {
  it("reads the packager's stage size", () => {
    const html = 'const scaffolding = new S();\n      scaffolding.width = 640;\n      scaffolding.height = 360;'
    expect(stageFromPackagedHtml(html)).toEqual({ width: 640, height: 360 })
  })
  it('is null when it is not there', () => {
    expect(stageFromPackagedHtml('<html></html>')).toBeNull()
  })
})

describe('checkFolder', () => {
  it('finds the files whatever their capitals, and the project', () => {
    const result = checkFolder(['Web.zip', 'windows.zip', 'Friendly Fire.sb3', 'notes.txt'])
    expect(result.found.map((file) => [file.id, file.actual])).toEqual([
      ['web', 'Web.zip'],
      ['windows', 'windows.zip'],
    ])
    expect(result.missing).toEqual([])
    expect(result.projects).toEqual(['Friendly Fire.sb3'])
  })

  it('reports web.zip missing', () => {
    expect(checkFolder(['mac.zip']).missing.map((file) => file.name)).toEqual(['web.zip'])
  })
})

describe('buildRelease', () => {
  it('lists downloads under the names visitors get', () => {
    const release = buildRelease(
      { width: 480, height: 360 },
      [{ id: 'mac', download: 'Friendly-Fire-Mac.zip', bytes: 1234 }],
      new Date('2026-12-20T12:00:00Z'),
    )
    expect(release).toEqual({
      stage: { width: 480, height: 360 },
      downloads: [{ id: 'mac', file: 'Friendly-Fire-Mac.zip', bytes: 1234 }],
      released: '2026-12-20T12:00:00.000Z',
    })
  })
})

describe('findGameRoot', () => {
  it('uses the top level when index.html is there', () => {
    expect(findGameRoot([{ name: 'index.html', file: true }, { name: 'assets', file: false }])).toBe('')
  })
  it('steps into a single folder', () => {
    expect(findGameRoot([{ name: 'Friendly Fire', file: false }])).toBe('Friendly Fire')
  })
  it('gives up otherwise', () => {
    expect(findGameRoot([{ name: 'a', file: false }, { name: 'b', file: false }])).toBeNull()
  })
})
