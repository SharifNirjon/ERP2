"use server";

import { revalidatePath } from "next/cache";
import {
  createForm,
  updateForm,
  publishForm,
  unpublishForm,
  createEffect,
  deleteEffect,
  type CreateFormInput,
  type UpdateFormInput,
  type CreateEffectInput,
} from "@/lib/services/form-service";
import { submitForm, type SubmitFormInput } from "@/lib/effects/run-form-effects";
import { runAction } from "@/lib/api/run-action";

export async function createFormAction(input: CreateFormInput) {
  return runAction(async () => {
    const created = await createForm(input);
    revalidatePath("/input");
    return created;
  });
}

export async function updateFormAction(formId: string, input: UpdateFormInput) {
  return runAction(async () => {
    const updated = await updateForm(formId, input);
    revalidatePath("/input");
    return updated;
  });
}

export async function publishFormAction(formId: string) {
  return runAction(async () => {
    const updated = await publishForm(formId);
    revalidatePath("/input");
    return updated;
  });
}

export async function unpublishFormAction(formId: string) {
  return runAction(async () => {
    const updated = await unpublishForm(formId);
    revalidatePath("/input");
    return updated;
  });
}

export async function createEffectAction(formId: string, input: CreateEffectInput) {
  return runAction(async () => {
    const created = await createEffect(formId, input);
    revalidatePath("/input");
    return created;
  });
}

export async function deleteEffectAction(effectId: string) {
  return runAction(async () => {
    await deleteEffect(effectId);
    revalidatePath("/input");
  });
}

export async function submitFormAction(formKey: string, input: SubmitFormInput) {
  return runAction(() => submitForm(formKey, input));
}
