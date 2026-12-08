import { createGroup } from "@/app/actions/groups";
import { ActionForm } from "@/components/action-form";
import { GroupSettingsFields } from "@/components/group-settings-fields";
import { requireUser } from "@/lib/session";

export default async function NewGroupPage() {
  await requireUser("/groups/new");

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Новая группа</h1>
      <ActionForm action={createGroup} className="card space-y-5">
        <GroupSettingsFields />
        <button className="btn-primary w-full sm:w-auto">Создать</button>
      </ActionForm>
    </div>
  );
}
