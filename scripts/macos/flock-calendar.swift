import EventKit
import Foundation

// Flock macOS native EventKit CLI bridge (read/write local Calendars).
// Always prints a single-line JSON object to stdout.

let isoWithFrac: ISO8601DateFormatter = {
  let formatter = ISO8601DateFormatter()
  formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
  return formatter
}()

let isoBasic: ISO8601DateFormatter = {
  let formatter = ISO8601DateFormatter()
  formatter.formatOptions = [.withInternetDateTime]
  return formatter
}()

func parseDate(_ raw: String?) -> Date? {
  guard let value = raw?.trimmingCharacters(in: .whitespacesAndNewlines), !value.isEmpty else {
    return nil
  }
  return isoWithFrac.date(from: value) ?? isoBasic.date(from: value)
}

func formatDate(_ date: Date) -> String {
  return isoWithFrac.string(from: date)
}

func colorHex(from cgColor: CGColor?) -> String {
  guard let cgColor = cgColor,
        let srgb = CGColorSpace(name: CGColorSpace.sRGB),
        let converted = cgColor.converted(to: srgb, intent: .defaultIntent, options: nil),
        let components = converted.components,
        components.count >= 3 else {
    return "#3b82f6"
  }
  let r = max(0, min(255, Int(round(components[0] * 255))))
  let g = max(0, min(255, Int(round(components[1] * 255))))
  let b = max(0, min(255, Int(round(components[2] * 255))))
  return String(format: "#%02x%02x%02x", r, g, b)
}

func permissionName(_ status: EKAuthorizationStatus) -> String {
  if #available(macOS 14.0, *) {
    switch status {
    case .fullAccess: return "fullAccess"
    case .writeOnly: return "writeOnly"
    case .denied: return "denied"
    case .restricted: return "restricted"
    case .notDetermined: return "notDetermined"
    @unknown default: return "unknown"
    }
  } else {
    switch status {
    case .authorized: return "fullAccess"
    case .denied: return "denied"
    case .restricted: return "restricted"
    case .notDetermined: return "notDetermined"
    default: return "unknown"
    }
  }
}

func emitJSON(_ payload: [String: Any]) {
  if let data = try? JSONSerialization.data(withJSONObject: payload, options: []),
     let text = String(data: data, encoding: .utf8) {
    print(text)
  } else {
    print("{\"ok\":false,\"error\":\"JSON serialization failed\"}")
  }
}

func requestAccess(_ store: EKEventStore) -> (granted: Bool, permission: String) {
  let current = EKEventStore.authorizationStatus(for: .event)
  if #available(macOS 14.0, *) {
    if current == .fullAccess {
      return (true, "fullAccess")
    }
    if current == .denied || current == .restricted {
      return (false, permissionName(current))
    }
    let semaphore = DispatchSemaphore(value: 0)
    var granted = false
    store.requestFullAccessToEvents { ok, _ in
      granted = ok
      semaphore.signal()
    }
    _ = semaphore.wait(timeout: .now() + 30)
    let updated = EKEventStore.authorizationStatus(for: .event)
    return (granted || updated == .fullAccess, permissionName(updated))
  } else {
    if current == .authorized {
      return (true, "fullAccess")
    }
    if current == .denied || current == .restricted {
      return (false, permissionName(current))
    }
    let semaphore = DispatchSemaphore(value: 0)
    var granted = false
    store.requestAccess(to: .event) { ok, _ in
      granted = ok
      semaphore.signal()
    }
    _ = semaphore.wait(timeout: .now() + 30)
    let updated = EKEventStore.authorizationStatus(for: .event)
    return (granted || updated == .authorized, permissionName(updated))
  }
}

func serializeCalendar(_ cal: EKCalendar, defaultId: String?) -> [String: Any] {
  return [
    "id": cal.calendarIdentifier,
    "title": cal.title,
    "source": cal.source?.title ?? "Local",
    "colorHex": colorHex(from: cal.cgColor),
    "writable": cal.allowsContentModifications,
    "isDefault": cal.calendarIdentifier == defaultId,
  ]
}

func serializeEvent(_ event: EKEvent) -> [String: Any] {
  let cal = event.calendar
  return [
    "id": event.eventIdentifier ?? "",
    "externalId": event.calendarItemExternalIdentifier ?? "",
    "title": event.title ?? "(无标题)",
    "startAt": formatDate(event.startDate),
    "endAt": formatDate(event.endDate),
    "allDay": event.isAllDay,
    "location": event.location ?? "",
    "notes": event.notes ?? "",
    "calendarId": cal?.calendarIdentifier ?? "",
    "calendarTitle": cal?.title ?? "",
    "calendarColorHex": colorHex(from: cal?.cgColor),
    "writable": cal?.allowsContentModifications ?? false,
  ]
}

func readStdinJSON() -> [String: Any]? {
  let data = FileHandle.standardInput.readDataToEndOfFile()
  guard !data.isEmpty,
        let parsed = try? JSONSerialization.jsonObject(with: data, options: []),
        let dict = parsed as? [String: Any] else {
    return nil
  }
  return dict
}

func flagValue(_ args: [String], _ name: String) -> String? {
  guard let index = args.firstIndex(of: name), index + 1 < args.count else {
    return nil
  }
  return args[index + 1]
}

func deniedPayload(_ permission: String) -> [String: Any] {
  return [
    "ok": false,
    "permission": permission,
    "error": "请在「系统设置 → 隐私与安全性 → 日历」中允许 Flock 访问日历",
  ]
}

let args = Array(CommandLine.arguments.dropFirst())
let command = args.first ?? "status"
let store = EKEventStore()

switch command {
case "status":
  let status = EKEventStore.authorizationStatus(for: .event)
  emitJSON([
    "ok": true,
    "permission": permissionName(status),
  ])

case "calendars":
  let access = requestAccess(store)
  guard access.granted else {
    emitJSON(deniedPayload(access.permission))
    break
  }
  let defaultId = store.defaultCalendarForNewEvents?.calendarIdentifier
  let calendars = store.calendars(for: .event)
    .map { serializeCalendar($0, defaultId: defaultId) }
  emitJSON([
    "ok": true,
    "permission": access.permission,
    "calendars": calendars,
  ])

case "events":
  let access = requestAccess(store)
  guard access.granted else {
    emitJSON(deniedPayload(access.permission))
    break
  }
  guard let from = parseDate(flagValue(args, "--from")),
        let to = parseDate(flagValue(args, "--to")),
        to > from else {
    emitJSON([
      "ok": false,
      "permission": access.permission,
      "error": "无效的时间范围参数（需要 --from 与 --to ISO8601 时间）",
    ])
    break
  }
  let filterCalendarId = flagValue(args, "--calendar-id")
  var targetCalendars: [EKCalendar]? = nil
  if let id = filterCalendarId, !id.isEmpty {
    if let match = store.calendar(withIdentifier: id) {
      targetCalendars = [match]
    } else {
      emitJSON([
        "ok": true,
        "permission": access.permission,
        "events": [],
      ])
      break
    }
  }
  let predicate = store.predicateForEvents(withStart: from, end: to, calendars: targetCalendars)
  let events = store.events(matching: predicate)
    .sorted { $0.startDate < $1.startDate }
    .map { serializeEvent($0) }
  emitJSON([
    "ok": true,
    "permission": access.permission,
    "events": events,
  ])

case "create":
  let access = requestAccess(store)
  guard access.granted else {
    emitJSON(deniedPayload(access.permission))
    break
  }
  guard let body = readStdinJSON(),
        let title = (body["title"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines),
        !title.isEmpty,
        let start = parseDate(body["startAt"] as? String),
        let end = parseDate(body["endAt"] as? String),
        end > start else {
    emitJSON([
      "ok": false,
      "permission": access.permission,
      "error": "创建日程参数无效（需要 title、startAt、endAt 且结束时间晚于开始时间）",
    ])
    break
  }
  let calendarId = (body["calendarId"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines)
  let targetCalendar: EKCalendar? = {
    if let id = calendarId, !id.isEmpty {
      return store.calendar(withIdentifier: id)
    }
    return store.defaultCalendarForNewEvents
  }()
  guard let calendar = targetCalendar, calendar.allowsContentModifications else {
    emitJSON([
      "ok": false,
      "permission": access.permission,
      "error": "目标日历不存在或为只读日历，无法写入",
    ])
    break
  }
  let event = EKEvent(eventStore: store)
  event.calendar = calendar
  event.title = title
  event.startDate = start
  event.endDate = end
  event.isAllDay = (body["allDay"] as? Bool) ?? false
  if let location = body["location"] as? String {
    event.location = location.trimmingCharacters(in: .whitespacesAndNewlines)
  }
  if let notes = body["notes"] as? String {
    event.notes = notes
  }
  do {
    try store.save(event, span: .thisEvent, commit: true)
    emitJSON([
      "ok": true,
      "permission": access.permission,
      "event": serializeEvent(event),
    ])
  } catch {
    emitJSON([
      "ok": false,
      "permission": access.permission,
      "error": "写入本地日历失败：\(error.localizedDescription)",
    ])
  }

case "update":
  let access = requestAccess(store)
  guard access.granted else {
    emitJSON(deniedPayload(access.permission))
    break
  }
  guard let body = readStdinJSON(),
        let id = (body["id"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines),
        !id.isEmpty,
        let event = store.event(withIdentifier: id) else {
    emitJSON([
      "ok": false,
      "permission": access.permission,
      "error": "未找到对应的本地日程事件",
    ])
    break
  }
  if let calendarId = (body["calendarId"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines),
     !calendarId.isEmpty {
    guard let targetCal = store.calendar(withIdentifier: calendarId),
          targetCal.allowsContentModifications else {
      emitJSON([
        "ok": false,
        "permission": access.permission,
        "error": "目标日历不存在或为只读日历",
      ])
      break
    }
    event.calendar = targetCal
  }
  guard event.calendar?.allowsContentModifications == true else {
    emitJSON([
      "ok": false,
      "permission": access.permission,
      "error": "该日程所属日历为只读，无法修改",
    ])
    break
  }
  if let title = (body["title"] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines), !title.isEmpty {
    event.title = title
  }
  let nextStart = parseDate(body["startAt"] as? String) ?? event.startDate!
  let nextEnd = parseDate(body["endAt"] as? String) ?? event.endDate!
  guard nextEnd > nextStart else {
    emitJSON([
      "ok": false,
      "permission": access.permission,
      "error": "结束时间必须晚于开始时间",
    ])
    break
  }
  event.startDate = nextStart
  event.endDate = nextEnd
  if let allDay = body["allDay"] as? Bool {
    event.isAllDay = allDay
  }
  if let location = body["location"] as? String {
    event.location = location.trimmingCharacters(in: .whitespacesAndNewlines)
  }
  if let notes = body["notes"] as? String {
    event.notes = notes
  }
  do {
    try store.save(event, span: .thisEvent, commit: true)
    emitJSON([
      "ok": true,
      "permission": access.permission,
      "event": serializeEvent(event),
    ])
  } catch {
    emitJSON([
      "ok": false,
      "permission": access.permission,
      "error": "更新本地日历失败：\(error.localizedDescription)",
    ])
  }

case "delete":
  let access = requestAccess(store)
  guard access.granted else {
    emitJSON(deniedPayload(access.permission))
    break
  }
  guard let id = flagValue(args, "--id")?.trimmingCharacters(in: .whitespacesAndNewlines),
        !id.isEmpty,
        let event = store.event(withIdentifier: id) else {
    emitJSON([
      "ok": false,
      "permission": access.permission,
      "error": "未找到要删除的本地日程事件",
    ])
    break
  }
  guard event.calendar?.allowsContentModifications == true else {
    emitJSON([
      "ok": false,
      "permission": access.permission,
      "error": "该日程所属日历为只读，无法删除",
    ])
    break
  }
  do {
    try store.remove(event, span: .thisEvent, commit: true)
    emitJSON([
      "ok": true,
      "permission": access.permission,
      "deletedId": id,
    ])
  } catch {
    emitJSON([
      "ok": false,
      "permission": access.permission,
      "error": "删除本地日历事件失败：\(error.localizedDescription)",
    ])
  }

default:
  emitJSON([
    "ok": false,
    "error": "不支持的子命令：\(command)",
  ])
}
