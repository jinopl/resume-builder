import { MenuButton } from '../ui/FileMenu';
import { IconChevronDown, IconCloud, IconCloudCheck, IconCloudDown, IconCloudUp, IconUnlink } from '../ui/icons';
import type { DocKind } from '../lib/pdf';
import { useDriveStore } from './useDriveStore';
import type { useDrive } from './useDrive';

type Drive = ReturnType<typeof useDrive>;

/**
 * The Google Drive pill next to File. Before connecting it starts the connect
 * flow in one click; once connected it's a menu whose icon shows the sync state.
 */
export function DrivePill({ drive, doc }: { drive: Drive; doc: DocKind }) {
  const busy = useDriveStore((s) => s.busy);
  const dirty = useDriveStore((s) => s.dirty);
  const link = drive.link;

  if (!drive.enabled) return null;

  if (!link) {
    return (
      <button
        type="button"
        className="pill drive-pill"
        onClick={() => void drive.connect()}
        disabled={busy === 'connect'}
        aria-label="Connect Google Drive"
        title="Save your resume to your own Google Drive"
      >
        {busy === 'connect' ? <span className="spinner" aria-hidden /> : <IconCloud />}
        <span className="drive-pill__text">Google Drive</span>
      </button>
    );
  }

  const state = busy
    ? busy === 'open'
      ? 'opening…'
      : busy === 'connect'
        ? 'connecting…'
        : 'saving…'
    : !link.syncedAt
      ? 'not saved yet'
      : dirty
        ? 'changes not saved'
        : 'up to date';
  const pending = !busy && (dirty || !link.syncedAt);

  return (
    <MenuButton
      label="Google Drive"
      triggerClass="drive-pill"
      triggerLabel={`Google Drive: ${state}`}
      header={
        <>
          <span className="menu__header-title">Google Drive · {state}</span>
          <span className="menu__header-sub">{link.email}</span>
        </>
      }
      items={[
        { label: 'Save to Drive', icon: <IconCloudUp />, onSelect: () => void drive.saveResume() },
        { label: 'Open from Drive', icon: <IconCloudDown />, onSelect: () => void drive.openResume() },
        {
          label: doc === 'cover' ? 'Save cover letter PDF to Drive' : 'Save resume PDF to Drive',
          icon: <IconCloudUp />,
          onSelect: () => void drive.savePdf(doc),
        },
        { label: 'Disconnect', icon: <IconUnlink />, onSelect: () => void drive.disconnect(), separated: true },
      ]}
      trigger={(open) => (
        <>
          <span className="drive-pill__icon">
            {busy ? <span className="spinner" aria-hidden /> : pending ? <IconCloud /> : <IconCloudCheck />}
            {pending && <span className="drive-pill__dot" aria-hidden />}
          </span>
          <span className="drive-pill__text">Google Drive</span>
          <IconChevronDown className={`chevron-icon drive-pill__chevron${open ? ' chevron-icon--open' : ''}`} />
        </>
      )}
    />
  );
}
