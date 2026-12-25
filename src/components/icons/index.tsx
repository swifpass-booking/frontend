'use client';

import type { ReactElement, SVGProps } from 'react';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import {
  Airplane01Icon as HugeAirplane01Icon,
  ArrowDown01Icon as HugeArrowDown01Icon,
  ArrowLeft01Icon as HugeArrowLeft01Icon,
  ArrowLeft02Icon as HugeArrowLeft02Icon,
  ArrowRight01Icon as HugeArrowRight01Icon,
  BedIcon as HugeBedIcon,
  Building03Icon as HugeBuilding03Icon,
  Building06Icon as HugeBuilding06Icon,
  Bus01Icon as HugeBus01Icon,
  Calendar03Icon as HugeCalendar03Icon,
  Cancel01Icon as HugeCancel01Icon,
  Clock01Icon as HugeClock01Icon,
  DashboardSquare01Icon as HugeDashboardSquare01Icon,
  Globe02Icon as HugeGlobe02Icon,
  Location01Icon as HugeLocation01Icon,
  Logout03Icon as HugeLogout03Icon,
  Menu01Icon as HugeMenu01Icon,
  Mic01Icon as HugeMic01Icon,
  MoreVerticalIcon as HugeMoreVerticalIcon,
  PencilEdit02Icon as HugePencilEdit02Icon,
  QrCodeIcon as HugeQrCodeIcon,
  Search01Icon as HugeSearch01Icon,
  SecurityCheckIcon as HugeSecurityCheckIcon,
  SentIcon as HugeSentIcon,
  SidebarLeftIcon as HugeSidebarLeftIcon,
  Tick02Icon as HugeTick02Icon,
  Ticket01Icon as HugeTicket01Icon,
  Train01Icon as HugeTrain01Icon,
  UserMultiple02Icon as HugeUserMultiple02Icon,
} from '@hugeicons/core-free-icons';
import type { TravelMode } from '@/types/domain';

/** Every icon in the app comes from here (hugeicons.com, free stroke set). */
type IconProps = Omit<SVGProps<SVGSVGElement>, 'ref' | 'strokeWidth'>;

const icon = (svg: IconSvgElement) =>
  function Icon(props: IconProps) {
    return <HugeiconsIcon icon={svg} strokeWidth={1.8} aria-hidden {...props} />;
  };

const PlaneIcon = icon(HugeAirplane01Icon);
const BusIcon = icon(HugeBus01Icon);
const TrainIcon = icon(HugeTrain01Icon);
const BedIcon = icon(HugeBedIcon);
const BuildingIcon = icon(HugeBuilding03Icon);

export const TicketIcon = icon(HugeTicket01Icon);
export const SearchIcon = icon(HugeSearch01Icon);
export const CalendarIcon = icon(HugeCalendar03Icon);
export const UsersIcon = icon(HugeUserMultiple02Icon);
export const CheckIcon = icon(HugeTick02Icon);
export const ChevronRightIcon = icon(HugeArrowRight01Icon);
export const ChevronLeftIcon = icon(HugeArrowLeft01Icon);
export const ChevronDownIcon = icon(HugeArrowDown01Icon);
export const ArrowLeftIcon = icon(HugeArrowLeft02Icon);
export const ShieldIcon = icon(HugeSecurityCheckIcon);
export const ClockIcon = icon(HugeClock01Icon);
export const MapPinIcon = icon(HugeLocation01Icon);
export const MenuIcon = icon(HugeMenu01Icon);
export const CloseIcon = icon(HugeCancel01Icon);
export const MicIcon = icon(HugeMic01Icon);
export const SendIcon = icon(HugeSentIcon);
export const SidebarIcon = icon(HugeSidebarLeftIcon);
export const NewChatIcon = icon(HugePencilEdit02Icon);
export const DashboardIcon = icon(HugeDashboardSquare01Icon);
export const QrIcon = icon(HugeQrCodeIcon);
export const GlobeIcon = icon(HugeGlobe02Icon);
export const LogoutIcon = icon(HugeLogout03Icon);
export const MoreIcon = icon(HugeMoreVerticalIcon);
export const CompanyIcon = icon(HugeBuilding06Icon);

const MODE_ICONS: Record<TravelMode, (props: IconProps) => ReactElement> = {
  air: PlaneIcon,
  bus: BusIcon,
  rail: TrainIcon,
  event: TicketIcon,
  hotel: BedIcon,
  resort: BedIcon,
  hall: BuildingIcon,
};

export function ModeIcon({ mode, ...props }: { mode: TravelMode } & IconProps) {
  const Cmp = MODE_ICONS[mode] || TicketIcon;
  return <Cmp {...props} />;
}
