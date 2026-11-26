import AppKit

let citron = NSColor(srgbRed: 209/255, green: 250/255, blue: 114/255, alpha: 1)
let moss = NSColor(srgbRed: 130/255, green: 163/255, blue: 77/255, alpha: 1)
let midnight = NSColor(srgbRed: 11/255, green: 20/255, blue: 32/255, alpha: 1)
let white = NSColor(srgbRed: 237/255, green: 244/255, blue: 250/255, alpha: 1)
let slate = NSColor(srgbRed: 22/255, green: 38/255, blue: 58/255, alpha: 1)

func mark(_ origin: NSPoint, _ size: CGFloat) {
    let main: [(CGFloat, CGFloat)] = [(16,30),(55,11),(94,30),(94,49),(55,30),(33,41),(33,86),(55,97),(77,86),(77,70),(55,81),(44,75),(44,53),(55,47),(66,53),(55,59),(55,68),(88,52),(112,64),(112,86),(55,114),(16,95)]
    let inner: [(CGFloat, CGFloat)] = [(88,52),(112,64),(88,76),(77,70),(88,64)]
    for (points, color) in [(main, citron), (inner, moss)] {
        let path = NSBezierPath()
        let vertices = points.map { NSPoint(x: origin.x + $0.0 * size / 128, y: origin.y + (128 - $0.1) * size / 128) }
        path.move(to: vertices[0])
        for point in vertices.dropFirst() { path.line(to: point) }
        path.close()
        color.setFill()
        path.fill()
    }
}
func render(_ width: Int, _ height: Int, _ name: String, draw: () -> Void) throws {
    let bitmap = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: width, pixelsHigh: height,
        bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB,
        bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)
    draw()
    NSGraphicsContext.restoreGraphicsState()
    try bitmap.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "web/" + name))
}
func text(_ line: String, _ x: Int, _ y: Int, _ size: CGFloat, _ weight: NSFont.Weight, _ color: NSColor) {
    (line as NSString).draw(at: NSPoint(x: x, y: y), withAttributes: [.font: NSFont.systemFont(ofSize: size, weight: weight), .foregroundColor: color])
}
try render(1024, 1024, "logo-1024.png") { mark(.zero, 1024) }
try render(1200, 630, "social.png") {
    midnight.setFill()
    NSBezierPath(rect: NSRect(x: 0, y: 0, width: 1200, height: 630)).fill()
    slate.setFill()
    NSBezierPath(rect: NSRect(x: 795, y: 70, width: 335, height: 490)).fill()
    mark(NSPoint(x: 810, y: 160), 300)
    mark(NSPoint(x: 62, y: 508), 57)
    text("PatchGate", 132, 513, 33, .semibold, white)
    text("Security evidence.", 64, 305, 64, .bold, white)
    text("Verified releases.", 64, 225, 64, .bold, citron)
    text("Primus zkTLS · Base Sepolia", 66, 112, 27, .medium, white)
}
