import XCTest
@testable import LightTuner

/// The iPhone runs the shared engine, so check it against the same expected values as the web and Android apps.
final class EngineTests: XCTestCase {
    private var repo: URL { URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../..").standardizedFileURL }

    func testEngineLoads() {
        XCTAssertTrue(Engine.shared.ready, "engine/core.js is missing from the app. Run npm run build:ios first.")
    }

    func testMatchesSharedValues() throws {
        let data = try Data(contentsOf: repo.appendingPathComponent("packages/core/data/vectors.json"))
        let root = try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: Any])
        var checked = 0
        for c in try XCTUnwrap(root["curve"] as? [[String: Any]]) {
            let saved = String(decoding: try JSONSerialization.data(withJSONObject: ["settings": c["settings"]!]), as: UTF8.self)
            let zone = try XCTUnwrap(TimeZone(identifier: c["zone"] as! String))
            for p in try XCTUnwrap(c["points"] as? [[Any]]) {
                let at = Date(timeIntervalSince1970: (p[0] as! NSNumber).doubleValue / 1000)
                let got = try XCTUnwrap(Engine.shared.now(at: at, saved: saved, zone: zone))
                let label = "\(c["name"]!) at \(at)"
                XCTAssertEqual(got.phase, p[1] as? String, label)
                XCTAssertEqual(got.nextAt ?? 0, (p[5] as! NSNumber).doubleValue, accuracy: 5, label)
                checked += 1
            }
        }
        XCTAssertGreaterThan(checked, 500)
    }

    func testReminderTimesFollowBedtime() throws {
        let zone = try XCTUnwrap(TimeZone(identifier: "America/New_York"))
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = zone
        let noon = try XCTUnwrap(calendar.date(from: DateComponents(year: 2026, month: 12, day: 10, hour: 12)))
        let saved = #"{"settings":{"wake":420,"bed":1320}}"#
        let times = Engine.shared.windDowns(from: noon, days: 3, saved: saved, zone: zone)
        XCTAssertEqual(times.count, 3)
        XCTAssertEqual(times.map { calendar.component(.hour, from: $0) }, [19, 19, 19])
    }

    func testScreenFilesAreInTheApp() {
        XCTAssertNotNil(Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "www"))
        XCTAssertEqual(Files.type(of: "js"), "text/javascript; charset=utf-8")
    }
}
