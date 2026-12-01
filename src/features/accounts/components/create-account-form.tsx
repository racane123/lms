import { ActionForm } from "@/components/shared/action-form";
import { NativeSelect } from "@/components/shared/native-select";
import { SubmitButton } from "@/components/shared/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createAccountAction } from "../actions";

export function CreateAccountForm() {
  return (
    <ActionForm action={createAccountAction} className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-2">
        <Label htmlFor="ca-name">Full name</Label>
        <Input id="ca-name" name="name" required maxLength={80} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="ca-identifier">Email or student ID</Label>
        <Input id="ca-identifier" name="identifier" required maxLength={120} autoComplete="off" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="ca-role">Role</Label>
        <NativeSelect id="ca-role" name="role" defaultValue="INSTRUCTOR" className="w-full">
          <option value="INSTRUCTOR">Teacher (instructor)</option>
          <option value="STUDENT">Student</option>
          <option value="ADMIN">Administrator</option>
        </NativeSelect>
      </div>
      <div className="flex items-end">
        <SubmitButton pendingText="Creating…">Create account</SubmitButton>
      </div>
    </ActionForm>
  );
}
