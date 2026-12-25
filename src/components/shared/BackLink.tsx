import { Button } from '@/components/ui/button';
import { ArrowLeftIcon } from '@/components/icons';

export const BackLink = ({ onClick, children }: { onClick: () => void; children: React.ReactNode }) => (
  <Button variant="link" size="sm" onClick={onClick} className="mb-3 h-auto text-sm font-semibold">
    <ArrowLeftIcon /> {children}
  </Button>
);
