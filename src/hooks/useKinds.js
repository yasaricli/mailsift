// Hooks
import useLang from "@/hooks/useLang";

// Store
import useLiveStore from "@/store/useLiveStore";

// Utils
import { KINDS } from "@/lib/kinds";

// The built-in kinds and your own tags, with their names and the props that color them.
const useKinds = () => {
  const { t } = useLang();
  const tags = useLiveStore((state) => state.tags);
  const tagOf = (kind) => tags.find((tag) => tag.key === kind);
  return {
    kinds: [...KINDS, ...tags.map((tag) => tag.key)],
    tags,
    name: (kind) => t.kinds[kind] || tagOf(kind)?.name || t.kinds.other,
    plural: (kind) => t.kindsPlural[kind] || tagOf(kind)?.name || t.kindsPlural.other,
    // built-in kinds take their tone from the stylesheet, tags carry their own color
    tone: (kind) => ({ "data-kind": tagOf(kind) ? "tag" : kind, style: tagOf(kind) ? { "--tone": tagOf(kind).color } : undefined }),
  };
};

export default useKinds;
