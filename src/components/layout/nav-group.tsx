import { useState } from 'react'
import { Link, useLocation } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { useAuthStore } from '@/stores/auth-store'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import {
  type NavCollapsible,
  type NavItem,
  type NavLink,
  type NavGroup as NavGroupProps,
} from './types'
import { filterNavItemsByPermission } from './nav-permission-filter'
import { NavItemLabel, NavSubGroupLabel, startsNewGroup } from './nav-item-label'

export function NavGroup({ title, items }: NavGroupProps) {
  const { state, isMobile } = useSidebar()
  const href = useLocation({ select: (location) => location.href })
  const session = useAuthStore((s) => s.auth.session)
  // Lọc theo quyền: mục không đủ quyền thì ẩn; nhóm rỗng thì ẩn cả nhóm.
  const visibleItems = filterNavItemsByPermission(items, session)
  // Kiểu accordion như menu KiotViet: mỗi lúc chỉ mở một menu xổ, mặc định mở
  // menu chứa trang hiện tại — tránh sidebar dài gấp mấy lần màn hình.
  const [openTitle, setOpenTitle] = useState<string | null>(
    () =>
      visibleItems.find((i) => i.items && checkIsActive(href, i, true))
        ?.title ?? null
  )
  if (visibleItems.length === 0) return null
  return (
    <SidebarGroup>
      <SidebarGroupLabel>{title}</SidebarGroupLabel>
      <SidebarMenu>
        {visibleItems.map((item) => {
          const key = `${item.title}-${item.url}`

          if (!item.items)
            return <SidebarMenuLink key={key} item={item} href={href} />

          if (state === 'collapsed' && !isMobile)
            return (
              <SidebarMenuCollapsedDropdown key={key} item={item} href={href} />
            )

          return (
            <SidebarMenuCollapsible
              key={key}
              item={item}
              href={href}
              open={openTitle === item.title}
              onOpenChange={(open) => setOpenTitle(open ? item.title : null)}
            />
          )
        })}
      </SidebarMenu>
    </SidebarGroup>
  )
}

function SidebarMenuLink({ item, href }: { item: NavLink; href: string }) {
  const { setOpenMobile } = useSidebar()
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        isActive={checkIsActive(href, item)}
        tooltip={item.comingSoon ? `${item.title} (Sắp có)` : item.title}
      >
        <Link to={item.url} onClick={() => setOpenMobile(false)}>
          {item.icon && <item.icon />}
          <NavItemLabel item={item} />
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

function SidebarMenuCollapsible({
  item,
  href,
  open,
  onOpenChange,
}: {
  item: NavCollapsible
  href: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { setOpenMobile } = useSidebar()
  return (
    <Collapsible
      asChild
      open={open}
      onOpenChange={onOpenChange}
      className='group/collapsible'
    >
      <SidebarMenuItem>
        <CollapsibleTrigger asChild>
          <SidebarMenuButton
            tooltip={item.title}
            isActive={!open && checkIsActive(href, item, true)}
          >
            {item.icon && <item.icon />}
            <span>{item.title}</span>
            <ChevronRight className='ms-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90 rtl:rotate-180' />
          </SidebarMenuButton>
        </CollapsibleTrigger>
        <CollapsibleContent className='CollapsibleContent'>
          {/* Bỏ lề phải mặc định (mx-3.5 + px-2.5) để tên mục con không bị xuống dòng. */}
          <SidebarMenuSub className='me-0 gap-0.5 pe-0 pt-1 pb-1.5'>
            {item.items.map((subItem, i) => [
              startsNewGroup(item.items, i) && (
                <NavSubGroupLabel
                  key={`group-${subItem.group}`}
                  label={subItem.group}
                  first={i === 0}
                />
              ),
              <SidebarMenuSubItem key={`${subItem.title}-${subItem.url}`}>
                <SidebarMenuSubButton
                  asChild
                  isActive={checkIsActive(href, subItem)}
                >
                  <Link to={subItem.url} onClick={() => setOpenMobile(false)}>
                    {subItem.icon && <subItem.icon />}
                    <NavItemLabel item={subItem} />
                  </Link>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>,
            ])}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  )
}

function SidebarMenuCollapsedDropdown({
  item,
  href,
}: {
  item: NavCollapsible
  href: string
}) {
  return (
    <SidebarMenuItem>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <SidebarMenuButton
            tooltip={item.title}
            isActive={checkIsActive(href, item)}
          >
            {item.icon && <item.icon />}
            <span>{item.title}</span>
            <ChevronRight className='ms-auto' />
          </SidebarMenuButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent side='right' align='start' sideOffset={4} className='w-56'>
          <DropdownMenuLabel>{item.title}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {item.items.map((sub, i) => [
            startsNewGroup(item.items, i) && (
              <DropdownMenuLabel
                key={`group-${sub.group}`}
                className='text-xs font-medium text-muted-foreground'
              >
                {sub.group}
              </DropdownMenuLabel>
            ),
            <DropdownMenuItem key={`${sub.title}-${sub.url}`} asChild>
              <Link
                to={sub.url}
                className={checkIsActive(href, sub) ? 'bg-secondary' : ''}
              >
                {sub.icon && <sub.icon />}
                <NavItemLabel item={sub} />
              </Link>
            </DropdownMenuItem>,
          ])}
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  )
}

function checkIsActive(href: string, item: NavItem, mainNav = false) {
  const path = href.split('?')[0]
  return (
    href === item.url || // /endpint?search=param
    path === item.url || // endpoint
    !!item?.items?.some((i) => i.url === href || i.url === path) || // if child nav is active
    (mainNav &&
      href.split('/')[1] !== '' &&
      href.split('/')[1] === item?.url?.split('/')[1])
  )
}
