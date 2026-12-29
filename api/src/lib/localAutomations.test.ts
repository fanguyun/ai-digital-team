import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import {
  discoverLocalAutomations,
  parseCronSchedule,
  parseRruleSchedule,
  parseTomlFields,
} from './localAutomations'

describe('localAutomations', () => {
  let root: string

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'pdt-local-auto-'))
  })

  afterEach(() => {
    rmSync(root, { recursive: true, force: true })
  })

  it('parses TOML fields including multiline prompts, arrays, and numbers', () => {
    const raw = `
id = "daily-brief"
name = "每日综合早报"
status = "ACTIVE"
rrule = "FREQ=DAILY;BYHOUR=10;BYMINUTE=0;BYSECOND=0"
target_thread_id = "01a1f190-1234-5678-9abc-def012345678"
cwds = ["/Users/fan/ai-digital-team", "/Users/fan/other"]
created_at = 1766640000000
prompt = """
第一行提示词
第二行提示词 "引用"
"""
`
    const parsed = parseTomlFields(raw)
    expect(parsed.id).toBe('daily-brief')
    expect(parsed.name).toBe('每日综合早报')
    expect(parsed.status).toBe('ACTIVE')
    expect(parsed.cwds).toEqual([
      '/Users/fan/ai-digital-team',
      '/Users/fan/other',
    ])
    expect(parsed.created_at).toBe(1766640000000)
    expect(parsed.prompt).toContain('第一行提示词')
    expect(parsed.prompt).toContain('第二行提示词 "引用"')
  })

  it('formats rrule and cron expressions into readable Chinese summaries', () => {
    expect(
      parseRruleSchedule('FREQ=DAILY;BYHOUR=10;BYMINUTE=0;BYSECOND=0')
    ).toMatchObject({
      kind: 'DAILY',
      hour: 10,
      minute: 0,
      summary: '每天 10:00',
    })

    expect(
      parseRruleSchedule('FREQ=WEEKLY;BYDAY=MO,WE,FR;BYHOUR=9;BYMINUTE=30')
    ).toMatchObject({
      kind: 'WEEKLY',
      hour: 9,
      minute: 30,
      weekdays: [1, 3, 5],
      summary: '每周一、周三、周五 09:30',
    })

    expect(parseRruleSchedule('FREQ=HOURLY;INTERVAL=4')).toMatchObject({
      kind: 'INTERVAL_HOURS',
      intervalHours: 4,
      summary: '每 4 小时',
    })

    expect(
      parseRruleSchedule(
        'DTSTART;TZID=Asia/Shanghai:20261215T073000\nRRULE:FREQ=DAILY'
      )
    ).toMatchObject({
      kind: 'DAILY',
      hour: 7,
      minute: 30,
      timezone: 'Asia/Shanghai',
      summary: '每天 07:30 · Asia/Shanghai',
    })

    expect(
      parseRruleSchedule(
        'DTSTART;TZID=Asia/Shanghai:20261218T160000\nRRULE:FREQ=WEEKLY;BYDAY=FR'
      )
    ).toMatchObject({
      kind: 'WEEKLY',
      hour: 16,
      minute: 0,
      weekdays: [5],
      timezone: 'Asia/Shanghai',
      summary: '每周五 16:00 · Asia/Shanghai',
    })

    expect(parseCronSchedule('CRON_TZ=Asia/Shanghai 0 10 * * *')).toMatchObject(
      {
        kind: 'DAILY',
        hour: 10,
        minute: 0,
        timezone: 'Asia/Shanghai',
        summary: '每天 10:00 · Asia/Shanghai',
      }
    )

    expect(parseCronSchedule('30 9 * * 1-5')).toMatchObject({
      kind: 'WEEKLY',
      hour: 9,
      minute: 30,
      weekdays: [1, 2, 3, 4, 5],
      summary: '工作日 09:30',
    })
  })

  it('discovers codex, antigravity, and dsh automations while tolerating missing/broken entries', async () => {
    const codexDir = join(root, 'codex')
    const agyDir = join(root, 'agy')
    const dshDir = join(root, 'dsh')

    mkdirSync(join(codexDir, 'brief'), { recursive: true })
    writeFileSync(
      join(codexDir, 'brief', 'automation.toml'),
      [
        'id = "brief-1"',
        'name = "每日综合早报"',
        'status = "ACTIVE"',
        'rrule = "FREQ=DAILY;BYHOUR=10;BYMINUTE=0;BYSECOND=0"',
        'target_thread_id = "thread-xyz"',
        'cwds = ["/Users/fan/ai-digital-team"]',
        'updated_at = 1766640000000',
        'prompt = """',
        '整理今日早报',
        '"""',
      ].join('\n')
    )

    mkdirSync(join(agyDir, 'daily-morning-briefing'), { recursive: true })
    writeFileSync(
      join(agyDir, 'daily-morning-briefing', 'sidecar.json'),
      JSON.stringify({
        builtin: 'schedule',
        display_name: '每日早报（10:00 北京时间）',
        description: '自动交付早报',
        args: [
          'CRON_TZ=Asia/Shanghai 0 10 * * *',
          '--reuse-conversation',
          'agentapi',
          'new-conversation',
          '--',
          '输出早报',
        ],
      })
    )
    // Non-schedule sidecar should be ignored
    mkdirSync(join(agyDir, 'helper-sidecar'), { recursive: true })
    writeFileSync(
      join(agyDir, 'helper-sidecar', 'sidecar.json'),
      JSON.stringify({ builtin: 'proxy', args: ['--port', '8080'] })
    )
    // Broken JSON should be ignored safely
    mkdirSync(join(agyDir, 'broken'), { recursive: true })
    writeFileSync(join(agyDir, 'broken', 'sidecar.json'), '{broken')

    mkdirSync(dshDir, { recursive: true })
    writeFileSync(
      join(dshDir, 'daily-check.json'),
      JSON.stringify({
        id: 'dsh-check',
        name: 'DSH 巡检',
        cron: '0 8 * * 1-5',
        enabled: false,
        prompt: '检查仓库状态',
      })
    )

    const items = await discoverLocalAutomations({
      codexRoot: codexDir,
      antigravityRoot: agyDir,
      dshRoots: [dshDir, join(root, 'missing-dsh')],
    })

    expect(items).toHaveLength(3)
    const codex = items.find((i) => i.source === 'codex')
    expect(codex).toMatchObject({
      id: 'codex:brief-1',
      name: '每日综合早报',
      enabled: true,
      status: 'ACTIVE',
      targetThreadId: 'thread-xyz',
      cwdPath: '/Users/fan/ai-digital-team',
      prompt: '整理今日早报',
    })
    expect(codex?.schedule.summary).toBe('每天 10:00')

    const agy = items.find((i) => i.source === 'antigravity')
    expect(agy).toMatchObject({
      id: 'antigravity:daily-morning-briefing',
      name: '每日早报（10:00 北京时间）',
      status: 'MANAGED_EXTERNALLY',
      enabled: true,
      prompt: '输出早报',
    })
    expect(agy?.schedule.summary).toBe('每天 10:00 · Asia/Shanghai')

    const dsh = items.find((i) => i.source === 'deepseek-harness')
    expect(dsh).toMatchObject({
      id: 'deepseek-harness:dsh-check',
      name: 'DSH 巡检',
      enabled: false,
      status: 'PAUSED',
      prompt: '检查仓库状态',
    })
    expect(dsh?.schedule.summary).toBe('工作日 08:00')
  })

  it('discovers DSH tasks from storages/schedule.json with session prefix stripping', async () => {
    const schedulePath = join(root, 'schedule.json')
    writeFileSync(
      schedulePath,
      JSON.stringify({
        unit: { name: 'schedule', version: 2 },
        global: null,
        tables: {
          tasks: {
            'schedule-1': {
              status: 'active',
              createdAt: '2026-12-14T06:59:52.711Z',
              updatedAt: '2026-12-27T23:30:00.688Z',
              record: {
                id: 'schedule-1',
                kind: 'rrule',
                title: '天气和出行',
                prompt: '生成深圳天气提醒',
                rrule:
                  'DTSTART;TZID=Asia/Shanghai:20261215T073000\nRRULE:FREQ=DAILY',
              },
              target: {
                kind: 'session',
                sessionId: 'session-9d8f438c-ee84-471a-af62-98f87a54cedc',
              },
              involvedSessionIds: [
                'session-968b612c-bcdf-4b0a-8731-1d4366a2397b',
                'session-9d8f438c-ee84-471a-af62-98f87a54cedc',
              ],
              lastDelivery: {
                deliveredAt: '2026-12-27T23:30:00.688Z',
                targetSessionId: 'session-9d8f438c-ee84-471a-af62-98f87a54cedc',
              },
              deliveryHistory: {
                records: [
                  {
                    targetSessionId:
                      'session-9d8f438c-ee84-471a-af62-98f87a54cedc',
                  },
                ],
              },
            },
            'schedule-2': {
              status: 'paused',
              record: {
                id: 'schedule-2',
                title: '每周回顾',
                prompt: '回顾本周提交',
                rrule:
                  'DTSTART;TZID=Asia/Shanghai:20261218T160000\nRRULE:FREQ=WEEKLY;BYDAY=FR',
              },
              target: {
                kind: 'session',
                sessionId: 'session-cf634673-44c3-493d-8d5b-acba6b654486',
              },
            },
          },
        },
      })
    )

    const items = await discoverLocalAutomations({
      codexRoot: join(root, 'missing-codex'),
      antigravityRoot: join(root, 'missing-agy'),
      dshRoots: [join(root, 'missing-dsh')],
      dshScheduleFile: schedulePath,
    })

    expect(items).toHaveLength(2)
    const weather = items.find((i) => i.externalId === 'schedule-1')
    expect(weather).toMatchObject({
      id: 'deepseek-harness:schedule-1',
      name: '天气和出行',
      status: 'ACTIVE',
      enabled: true,
      targetThreadId: '9d8f438c-ee84-471a-af62-98f87a54cedc',
      involvedSessionIds: [
        '9d8f438c-ee84-471a-af62-98f87a54cedc',
        '968b612c-bcdf-4b0a-8731-1d4366a2397b',
      ],
      lastDeliveredAt: '2026-12-27T23:30:00.688Z',
      configPath: schedulePath,
    })
    expect(weather?.schedule.summary).toBe('每天 07:30 · Asia/Shanghai')

    const weekly = items.find((i) => i.externalId === 'schedule-2')
    expect(weekly).toMatchObject({
      id: 'deepseek-harness:schedule-2',
      name: '每周回顾',
      status: 'PAUSED',
      enabled: false,
      targetThreadId: 'cf634673-44c3-493d-8d5b-acba6b654486',
    })
    expect(weekly?.schedule.summary).toBe('每周五 16:00 · Asia/Shanghai')
  })

  it('reads AGY sidecar enabled state from config.json and runtime sessions from sidecar_data events', async () => {
    const sidecarsDir = join(root, 'sidecars')
    const dataDir = join(root, 'sidecar_data')
    const configPath = join(root, 'config.json')

    mkdirSync(join(sidecarsDir, 'daily-morning-briefing'), { recursive: true })
    writeFileSync(
      join(sidecarsDir, 'daily-morning-briefing', 'sidecar.json'),
      JSON.stringify({
        builtin: 'schedule',
        display_name: '每日早报（10:00 北京时间）',
        args: ['CRON_TZ=Asia/Shanghai 0 10 * * *', '--', '输出早报'],
      })
    )
    mkdirSync(join(dataDir, 'daily-morning-briefing', 'events'), {
      recursive: true,
    })
    writeFileSync(
      join(
        dataDir,
        'daily-morning-briefing',
        'events',
        '20261228_100000_old.json'
      ),
      JSON.stringify({
        timestampMs: '1798423200000',
        payload: { sendMessage: { recipientId: 'conv-old' } },
      })
    )
    writeFileSync(
      join(
        dataDir,
        'daily-morning-briefing',
        'events',
        '20261229_100000_new.json'
      ),
      JSON.stringify({
        timestampMs: '1798509600000',
        payload: { sendMessage: { recipientId: 'conv-latest' } },
      })
    )
    writeFileSync(
      configPath,
      JSON.stringify({
        sidecars: {
          'daily-morning-briefing': { enabled: true },
        },
      })
    )

    const items = await discoverLocalAutomations({
      codexRoot: join(root, 'missing-codex'),
      antigravityRoot: sidecarsDir,
      antigravitySidecarDataRoot: dataDir,
      antigravityConfigFile: configPath,
      dshRoots: [join(root, 'missing-dsh')],
      dshScheduleFile: join(root, 'missing-schedule.json'),
    })

    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({
      id: 'antigravity:daily-morning-briefing',
      status: 'ACTIVE',
      enabled: true,
      targetThreadId: 'conv-latest',
      involvedSessionIds: ['conv-latest', 'conv-old'],
      lastDeliveredAt: new Date(1798509600000).toISOString(),
    })
  })
})
