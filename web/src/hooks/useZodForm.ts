import { zodResolver } from "@hookform/resolvers/zod";
import { DefaultValues, Resolver, useForm } from "react-hook-form";
import { z } from "zod";

/** react-hook-form + zod in one line:  const form = useZodForm(loginSchema) */
export function useZodForm<S extends z.ZodTypeAny>(schema: S, defaultValues?: DefaultValues<z.input<S>>) {
  return useForm<z.input<S>, unknown, z.output<S>>({
    resolver: zodResolver(schema as never) as unknown as Resolver<z.input<S>, unknown, z.output<S>>,
    defaultValues,
  });
}
