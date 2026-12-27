import { Download } from 'lucide-react';
import Button from '../ui/Button';
import { useAction } from '../../hooks/useAction';
import { candidateService } from '../../services/candidateService';

// Shown only when the backend has the real file. Demo resumes have details but no file.
export default function ResumeDownloadButton({ resume }) {
  const [download, downloading] = useAction(async () => {
    const file = await candidateService.downloadResume(resume.documentId);
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = resume.fileName;
    link.click();
    URL.revokeObjectURL(url);
  });

  if (!resume?.documentId) return null;
  return <Button variant="secondary" size="sm" icon={Download} loading={downloading} onClick={download}>Download</Button>;
}
