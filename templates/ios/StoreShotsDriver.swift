// StoreShotsDriver.swift - a capture-only driver for native iOS apps that have no UI tests.
//
// Use it ONLY in a throwaway copy of the project, or through temp.mjs, and never ship it.
// It lets a host script drive the running simulator app without Accessibility permission,
// Maestro or an XCUITest target: the app polls a command file on the Mac's disk (simulator
// apps can read host paths) and answers in an ack file.
//
//   1. Add this file to the app target (or paste it at the end of AppDelegate.swift).
//   2. Call  StoreShotsDriver.start()  first thing in application(_:didFinishLaunchingWithOptions:).
//   3. Drive it with scripts/ios-driver.sh:
//        ios-driver.sh <udid> dump                 # labels, buttons and cells with centre x,y in points
//        ios-driver.sh <udid> "tap 220 506"        # UIControl action, cell selection or tap recogniser
//        ios-driver.sh <udid> "tab 3"              # select a UITabBar item (its buttons do not answer tap)
//        ios-driver.sh <udid> "scroll 200 500 0 400" "text Hello" back endedit
//        ios-driver.sh <udid> "setdef onboardingDone true"   # UserDefaults bool or string
//        ios-driver.sh <udid> wait:3 shot:home      # host side: pause, take a screenshot
//
// start() also turns the notification permission request into a no-op, so no system alert
// covers the app. Coordinates are in points, as printed by `dump`; never guess them.

#if DEBUG
import UIKit
import UserNotifications

final class StoreShotsDriver: NSObject {
    static let shared = StoreShotsDriver()
    static let cmdPath = "/tmp/store_shots_cmd"
    static let ackPath = "/tmp/store_shots_ack"
    var timer: Timer?
    /// Topmost presented view controller, following navigation and tab containers.
    static func top(_ base: UIViewController? = nil) -> UIViewController? {
        let root = base ?? UIApplication.shared.windows.first(where: { $0.isKeyWindow })?.rootViewController
        if let nav = root as? UINavigationController { return top(nav.visibleViewController) ?? nav }
        if let tab = root as? UITabBarController, let sel = tab.selectedViewController { return top(sel) }
        if let presented = root?.presentedViewController { return top(presented) }
        return root
    }
    static func start() {
        if let m = class_getInstanceMethod(UNUserNotificationCenter.self, #selector(UNUserNotificationCenter.requestAuthorization(options:completionHandler:))) {
            let blk: @convention(block) (AnyObject, UInt, Any?) -> Void = { _, _, _ in }
            method_setImplementation(m, imp_implementationWithBlock(blk))
        }
        DispatchQueue.main.async {
            shared.timer = Timer.scheduledTimer(withTimeInterval: 0.25, repeats: true) { _ in shared.poll() }
        }
    }
    func topWindow() -> UIWindow? {
        let ws = UIApplication.shared.windows.filter { !$0.isHidden && $0.alpha > 0 && $0.bounds.width > 100 }
        return ws.last(where: { $0.isKeyWindow }) ?? ws.last
    }
    func allWindows() -> [UIWindow] {
        return UIApplication.shared.windows.filter { !$0.isHidden && $0.alpha > 0 }.reversed()
    }
    func poll() {
        guard let s = try? String(contentsOfFile: StoreShotsDriver.cmdPath, encoding: .utf8) else { return }
        try? FileManager.default.removeItem(atPath: StoreShotsDriver.cmdPath)
        var out = ""
        for line in s.split(separator: "\n") { out += run(String(line)) + "\n" }
        try? out.write(toFile: StoreShotsDriver.ackPath, atomically: true, encoding: .utf8)
    }
    func hit(_ p: CGPoint) -> UIView? {
        for w in allWindows() { if let v = w.hitTest(w.convert(p, from: nil), with: nil), v !== w { return v } }
        return nil
    }
    func run(_ line: String) -> String {
        let a = line.split(separator: " ", maxSplits: 1).map(String.init)
        guard let c = a.first else { return "empty" }
        let rest = a.count > 1 ? a[1] : ""
        let n = rest.split(separator: " ").compactMap { Double($0) }
        switch c {
        case "tap":
            guard n.count >= 2 else { return "bad" }
            return tap(CGPoint(x: n[0], y: n[1]))
        case "scroll":
            guard n.count >= 4, let v = hit(CGPoint(x: n[0], y: n[1])) else { return "noview" }
            var x: UIView? = v
            while let cur = x {
                if let sv = cur as? UIScrollView, sv.isScrollEnabled {
                    let horizontal = abs(n[2]) > abs(n[3])
                    let can = horizontal ? sv.contentSize.width > sv.bounds.width + 1 : sv.contentSize.height > sv.bounds.height + 1
                    if can {
                        var o = sv.contentOffset; o.x += CGFloat(n[2]); o.y += CGFloat(n[3])
                        o.x = max(-sv.adjustedContentInset.left, min(o.x, sv.contentSize.width - sv.bounds.width + sv.adjustedContentInset.right))
                        o.y = max(-sv.adjustedContentInset.top, min(o.y, sv.contentSize.height - sv.bounds.height + sv.adjustedContentInset.bottom))
                        sv.setContentOffset(o, animated: false)
                        sv.delegate?.scrollViewDidScroll?(sv)
                        sv.delegate?.scrollViewDidEndDecelerating?(sv)
                        return "scrolled \(type(of: sv)) \(o)"
                    }
                }
                x = cur.superview
            }
            return "noscroll"
        case "tab":
            guard let i = n.first.map({ Int($0) }) else { return "bad" }
            for w in allWindows() { if let tb = findTab(w), let items = tb.items, i < items.count { tb.selectedItem = items[i]; tb.delegate?.tabBar?(tb, didSelect: items[i]); return "tab \(i)" } }
            return "notab"
        case "back":
            guard let top = StoreShotsDriver.top() else { return "notop" }
            if let nav = top.navigationController, nav.viewControllers.count > 1 { nav.popViewController(animated: false); return "pop" }
            top.dismiss(animated: false); return "dismiss"
        case "text":
            if let r = findFirstResponder() as? UIKeyInput { r.insertText(rest); return "typed" }
            return "noresponder"
        case "endedit":
            topWindow()?.endEditing(true); return "ok"
        case "setdef":
            let kv = rest.split(separator: " ", maxSplits: 1).map(String.init)
            if kv.count == 2 { UserDefaults.standard.set(kv[1] == "true" ? true : (kv[1] == "nil" ? nil : kv[1]), forKey: kv[0]) }
            return "set"
        case "dump":
            var out = "TOP \(StoreShotsDriver.top().map { String(describing: type(of: $0)) } ?? "nil")\n"
            for w in allWindows() { out += "WINDOW \(type(of: w)) \(w.frame)\n"; dump(w, w, 0, &out) }
            return out
        default: return "unknown"
        }
    }
    func findTab(_ v: UIView) -> UITabBar? {
        if let t = v as? UITabBar, !t.isHidden { return t }
        for s in v.subviews { if let r = findTab(s) { return r } }
        return nil
    }
    func findFirstResponder() -> UIResponder? {
        for w in allWindows() { if let r = fr(w) { return r } }
        return nil
    }
    func fr(_ v: UIView) -> UIView? {
        if v.isFirstResponder { return v }
        for s in v.subviews { if let r = fr(s) { return r } }
        return nil
    }
    func dump(_ v: UIView, _ w: UIWindow, _ d: Int, _ out: inout String) {
        if v.isHidden || v.alpha < 0.01 { return }
        let f = v.convert(v.bounds, to: nil)
        var t = ""
        if let l = v as? UILabel, let s = l.text, !s.isEmpty { t = "L:" + s.prefix(40) }
        else if let b = v as? UIButton { t = "B:" + (b.title(for: .normal) ?? b.accessibilityLabel ?? "") + (b.isEnabled ? "" : "(off)") }
        else if v is UICollectionViewCell { t = "CELL" }
        else if v is UITableViewCell { t = "TCELL" }
        else if v is UITextField || v is UITextView || v is UISearchBar { t = "TEXT" }
        else if v is UISwitch || v is UISlider || v is UISegmentedControl { t = "CTRL" }
        else if let g = v.gestureRecognizers, g.contains(where: { $0 is UITapGestureRecognizer }), !(v is UIScrollView) { t = "TAPGR" }
        if !t.isEmpty && f.width > 1 && f.intersects(w.bounds) {
            out += "\(Int(f.midX)),\(Int(f.midY)) [\(Int(f.width))x\(Int(f.height))] \(type(of: v)) \(t.replacingOccurrences(of: "\n", with: " "))\n"
        }
        for s in v.subviews { dump(s, w, d + 1, &out) }
    }
    func tap(_ p: CGPoint) -> String {
        guard let v = hit(p) else { return "noview" }
        var x: UIView? = v
        while let cur = x {
            if let c = cur as? UIControl, c.isEnabled, !(c is UITextField) {
                if !c.allTargets.isEmpty || c is UISwitch || c is UISegmentedControl {
                    if let sw = c as? UISwitch { sw.setOn(!sw.isOn, animated: false); sw.sendActions(for: .valueChanged) }
                    else { c.sendActions(for: .touchUpInside); c.sendActions(for: .primaryActionTriggered) }
                    return "control \(type(of: c))"
                }
            }
            if let tf = cur as? UITextField { tf.becomeFirstResponder(); return "textfield" }
            if let tv = cur as? UITextView, tv.isEditable { tv.becomeFirstResponder(); return "textview" }
            if let cell = cur as? UICollectionViewCell {
                var s: UIView? = cell.superview
                while let ss = s, !(ss is UICollectionView) { s = ss.superview }
                if let cv = s as? UICollectionView, let ip = cv.indexPath(for: cell) {
                    if cv.delegate?.collectionView?(cv, shouldSelectItemAt: ip) ?? true {
                        cv.selectItem(at: ip, animated: false, scrollPosition: [])
                        cv.delegate?.collectionView?(cv, didSelectItemAt: ip)
                    }
                    return "collcell \(ip)"
                }
            }
            if let cell = cur as? UITableViewCell {
                var s: UIView? = cell.superview
                while let ss = s, !(ss is UITableView) { s = ss.superview }
                if let tv = s as? UITableView, let ip = tv.indexPath(for: cell) {
                    tv.selectRow(at: ip, animated: false, scrollPosition: .none)
                    tv.delegate?.tableView?(tv, didSelectRowAt: ip)
                    return "tablecell \(ip)"
                }
            }
            if let grs = cur.gestureRecognizers {
                for g in grs where g is UITapGestureRecognizer && g.isEnabled {
                    if let targets = g.value(forKey: "targets") as? [NSObject] {
                        var fired = false
                        for t in targets {
                            let d = t.description // (action=foo:, target=<...>)
                            if let r = d.range(of: "action="), let e = d[r.upperBound...].firstIndex(of: ",") {
                                let sel = NSSelectorFromString(String(d[r.upperBound..<e]))
                                if let tgt = t.value(forKey: "target") as? NSObject, tgt.responds(to: sel) { tgt.perform(sel, with: g); fired = true }
                            }
                        }
                        if fired { return "tapgr \(type(of: cur))" }
                    }
                }
            }
            x = cur.superview
        }
        return "nothing \(type(of: v))"
    }
}
#endif
