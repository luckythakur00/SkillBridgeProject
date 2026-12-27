import { useNavigate, useSearchParams } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { AuthShell } from '../../components/layout/Layouts';
import Button from '../../components/ui/Button';
import { Field } from '../../components/ui/Form';
import { useForm } from '../../hooks/useForm';
import { useAction } from '../../hooks/useAction';
import { authService } from '../../services/authService';
import { matches, password, required } from '../../utils/validators';

// Opened from the reset link: /reset-password?token=...
export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const form = useForm(
    { newPassword: '', confirmPassword: '' },
    {
      newPassword: [required('New password'), password()],
      confirmPassword: [required('Please confirm your password'), matches('newPassword', 'Passwords do not match.')],
    },
  );
  const [save, pending] = useAction(
    () => authService.resetPassword({ token: searchParams.get('token'), newPassword: form.values.newPassword }),
    { success: 'Password changed. You can sign in now.' },
  );

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (form.validate() && (await save())) navigate('/login/candidate', { replace: true });
  };

  return (
    <AuthShell>
      <h1 className="text-2xl font-bold">Choose a new password</h1>
      <p className="mt-1 mb-6 text-sm text-slate-500">Use at least 8 characters.</p>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Field form={form} as="password" name="newPassword" label="New password" icon={Lock} autoComplete="new-password" required />
        <Field form={form} as="password" name="confirmPassword" label="Confirm password" icon={Lock} autoComplete="new-password" required />
        <Button type="submit" size="lg" fullWidth loading={pending}>Save new password</Button>
      </form>
    </AuthShell>
  );
}
