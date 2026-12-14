// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "QuintalAppleKit",
  platforms: [.iOS(.v17), .macOS(.v14)],
  products: [
    .library(name: "QuintalAppleKit", targets: ["QuintalAppleKit"])
  ],
  targets: [
    .target(name: "QuintalAppleKit", path: "Sources"),
    .testTarget(
      name: "QuintalAppleKitTests", dependencies: ["QuintalAppleKit"],
      path: "Tests/QuintalAppleKitTests"),
  ])
