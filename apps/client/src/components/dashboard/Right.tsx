import { ScrollArea } from "../ui/scroll-area";
import { Separator } from "../ui/separator";
import { SpatialAudio } from "./right/SpatialAudio";

export const Right = () => {
  return (
    <div className="w-full lg:w-80 lg:flex-shrink-0 border-l border-neutral-800/50 bg-neutral-900/50 backdrop-blur-md flex flex-col h-full">
      <div className="relative">
        <Separator className="bg-neutral-800/50" />
      </div>
      <ScrollArea className="flex-1 h-full">
        <SpatialAudio />
      </ScrollArea>
    </div>
  );
};
