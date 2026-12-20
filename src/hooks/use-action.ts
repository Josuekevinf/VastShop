import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { errorMessage } from "@/lib/format";

type Result = { error: { message: string } | null };

/** Runs a write, shows the outcome, then refreshes every list the change touches. */
export function useAction() {
  const qc = useQueryClient();
  return async (fn: () => PromiseLike<Result>, ok: string | null, keys: string[]): Promise<boolean> => {
    let res: Result;
    try {
      res = await fn();
    } catch (e) {
      res = { error: { message: errorMessage(e) } };
    }
    if (res.error) {
      toast.error(errorMessage(res.error));
      return false;
    }
    if (ok) toast.success(ok);
    await Promise.all(keys.map((k) => qc.invalidateQueries({ queryKey: [k] })));
    return true;
  };
}
