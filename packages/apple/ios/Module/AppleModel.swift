import Foundation
import UIKit
import Vision

#if canImport(FoundationModels)
  import FoundationModels
#endif

/// The request @quintal/ai sends as JSON: see AppleModelRequest and AppleSchema in
/// packages/ai/src/apple. Every rule about which schemas are accepted lives there.
struct AppleModelRequest: Decodable {
  let instructions: String
  let prompt: String
  let schema: AppleSchemaNode
  let images: [AppleModelImage]
}

struct AppleModelImage: Decodable {
  let mimeType: String
  let data: String
}

indirect enum AppleSchemaNode: Decodable {
  case object(name: String, description: String?, properties: [AppleSchemaProperty])
  case array(items: AppleSchemaNode)
  case string(choices: [String]?)
  case number
  case integer
  case boolean

  private enum Keys: String, CodingKey {
    case type, name, description, properties, items, choices
  }

  init(from decoder: Decoder) throws {
    let container = try decoder.container(keyedBy: Keys.self)
    switch try container.decode(String.self, forKey: .type) {
    case "object":
      self = .object(
        name: try container.decode(String.self, forKey: .name),
        description: try container.decodeIfPresent(String.self, forKey: .description),
        properties: try container.decode([AppleSchemaProperty].self, forKey: .properties))
    case "array":
      self = .array(items: try container.decode(AppleSchemaNode.self, forKey: .items))
    case "string":
      self = .string(choices: try container.decodeIfPresent([String].self, forKey: .choices))
    case "number": self = .number
    case "integer": self = .integer
    case "boolean": self = .boolean
    case let other:
      throw DecodingError.dataCorruptedError(
        forKey: .type, in: container, debugDescription: "Unknown schema type \(other)")
    }
  }
}

struct AppleSchemaProperty: Decodable {
  let name: String
  let description: String?
  let optional: Bool
  let schema: AppleSchemaNode
}

enum AppleModelFailure: LocalizedError {
  case unavailable(String)
  case unreadableImage
  case noTextInPhoto

  var errorDescription: String? {
    switch self {
    case .unavailable(let reason): "Apple's model isn't available: \(reason)."
    case .unreadableImage: "The photo couldn't be opened."
    case .noTextInPhoto: "No text was found in the photo."
    }
  }
}

#if canImport(FoundationModels)
  @available(iOS 27.0, *)
  enum AppleModel {
    static func availability() -> String {
      switch PrivateCloudComputeLanguageModel().availability {
      case .available: "available"
      case .unavailable(let reason):
        switch reason {
        case .deviceNotEligible: "deviceNotEligible"
        case .systemNotReady: "systemNotReady"
        @unknown default: "systemNotReady"
        }
      }
    }

    static func respond(_ json: String) async throws -> String {
      let request = try JSONDecoder().decode(AppleModelRequest.self, from: Data(json.utf8))
      let model = PrivateCloudComputeLanguageModel()
      guard model.isAvailable else { throw AppleModelFailure.unavailable(availability()) }
      let images = try request.images.map(cgImage)
      let schema = try GenerationSchema(root: dynamic(request.schema, at: "Output"), dependencies: [])
      let session = LanguageModelSession(model: model, instructions: request.instructions)
      let response: LanguageModelSession.Response<GeneratedContent>
      if images.isEmpty {
        response = try await session.respond(to: request.prompt, schema: schema)
      } else if model.capabilities.contains(.vision) {
        response = try await session.respond(schema: schema) {
          request.prompt
          for image in images { Attachment(image) }
        }
      } else {
        let text = try await recognizedText(in: images)
        response = try await session.respond(
          to: "\(request.prompt)\n\nThe text on the photo, as recognized:\n\(text)", schema: schema)
      }
      return response.content.jsonString
    }

    /// Each named node is named after its place in the answer, so no two names clash.
    private static func dynamic(_ node: AppleSchemaNode, at path: String) -> DynamicGenerationSchema {
      switch node {
      case let .object(name, description, properties):
        DynamicGenerationSchema(
          name: name, description: description, representNilExplicitlyInGeneratedContent: true,
          properties: properties.map {
            DynamicGenerationSchema.Property(
              name: $0.name, description: $0.description,
              schema: dynamic($0.schema, at: "\(path)_\($0.name)"), isOptional: $0.optional)
          })
      case let .array(items):
        DynamicGenerationSchema(arrayOf: dynamic(items, at: "\(path)_item"))
      case let .string(choices?):
        DynamicGenerationSchema(name: path, anyOf: choices)
      case .string(nil):
        DynamicGenerationSchema(type: String.self)
      case .number:
        DynamicGenerationSchema(type: Double.self)
      case .integer:
        DynamicGenerationSchema(type: Int.self)
      case .boolean:
        DynamicGenerationSchema(type: Bool.self)
      }
    }
  }
#endif

@available(iOS 27.0, *)
private func cgImage(_ image: AppleModelImage) throws -> CGImage {
  guard let data = Data(base64Encoded: image.data), let picture = UIImage(data: data),
    let cgImage = picture.cgImage
  else { throw AppleModelFailure.unreadableImage }
  return cgImage
}

/// For a model that can't see images: the phone's own text recognition reads the photo first.
@available(iOS 27.0, *)
private func recognizedText(in images: [CGImage]) async throws -> String {
  var lines: [String] = []
  for image in images {
    var request = RecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.recognitionLanguages = [Locale.Language(identifier: "pt-BR"), Locale.Language(identifier: "en-US")]
    let observations = try await request.perform(on: image)
    lines += observations.compactMap { $0.topCandidates(1).first?.string }
  }
  guard !lines.isEmpty else { throw AppleModelFailure.noTextInPhoto }
  return lines.joined(separator: "\n")
}
