import { Composition, registerRoot, Still } from "remotion";
import { ExamplePicture, ExampleVideo, exampleLength } from "./example.tsx";

function Studio() {
  return (
    <>
      <Composition
        id="ExampleVideo"
        component={ExampleVideo}
        width={1080}
        height={1920}
        defaultProps={{ lines: [] }}
        calculateMetadata={exampleLength}
      />
      <Still id="ExamplePicture" component={ExamplePicture} width={1080} height={1350} />
    </>
  );
}

registerRoot(Studio);
