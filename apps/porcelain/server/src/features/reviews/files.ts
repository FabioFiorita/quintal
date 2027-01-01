import { emptyFolder, readFrom, type Bucket } from "../../bucket.ts";
import { CloudError } from "../../errors.ts";

const largestFile = 95 * 1024 * 1024;

interface Place {
  computerId: string;
  topicId: string;
}

const keyOf = ({ computerId, topicId }: Place, name: string) => `${computerId}/${topicId}/${name}`;

export type FileService = ReturnType<typeof fileService>;

export const fileService = (bucket: Bucket) => ({
  async take(
    place: Place,
    name: string,
    { type, size, body }: { type: string; size: number; body: ReadableStream },
  ) {
    if (size > largestFile) throw new CloudError("file_too_large");
    await bucket.put(keyOf(place, name), body, { httpMetadata: { contentType: type } });
  },
  read: async (place: Place, name: string, asked: Headers) =>
    readFrom(bucket, keyOf(place, name), asked),
  removeAll: (computerId: string) => emptyFolder(bucket, `${computerId}/`),
});
