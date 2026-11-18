import React, { ReactNode } from "react";
import {
  Avatar,
  AppShell,
  Burger,
  Group,
  NavLink,
  UnstyledButton,
  rem,
  px,
  Kbd,
  useMantineColorScheme,
  MantineColorScheme,
} from "@mantine/core";
import { useDisclosure, useHeadroom } from "@mantine/hooks";
import { Link, useLocation } from "react-router-dom";
import {
  IconBlockquote,
  IconHome,
  IconLogout,
  IconMoon,
  IconTags,
  IconRss,
  IconSearch,
  IconSettings,
  IconSquareRoundedPlus,
  IconStar,
  IconSun,
  IconSunMoon,
} from "@tabler/icons-react";
import LynxLogo from "@/components/LynxLogo";
import URLS from "@/lib/urls";
import classes from "./LynxShell.module.css";
import { usePocketBase } from "@/hooks/usePocketBase";
import { useCommandMenu } from "@/lib/CommandMenuContext";

const links = [
  { link: URLS.HOME, label: "Home", icon: IconHome },
  { link: URLS.ADD_LINK, label: "Add Link", icon: IconSquareRoundedPlus },
  { link: URLS.HIGHLIGHTS, label: "Highlights", icon: IconBlockquote },
  { link: URLS.FAVORITES, label: "Favorites", icon: IconStar },
  { link: URLS.TAGS, label: "Tags", icon: IconTags },
  { link: URLS.FEEDS, label: "Feeds", icon: IconRss },
  { link: URLS.SETTINGS, label: "Settings", icon: IconSettings },
];

interface LynxShellProps {
  children: ReactNode;
}

const ColorSchemeToggle = () => {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const label = colorScheme.charAt(0).toUpperCase() + colorScheme.slice(1);

  let nextColorScheme: MantineColorScheme = "light";
  let icon = <IconSunMoon size={20} stroke={1.5} />;
  if (colorScheme === "dark") {
    nextColorScheme = "auto";
    icon = <IconMoon size={20} stroke={1.5} />;
  } else if (colorScheme === "light") {
    nextColorScheme = "dark";
    icon = <IconSun size={20} stroke={1.5} />;
  }
  return (
    <NavLink
      onClick={() => setColorScheme(nextColorScheme)}
      label={label}
      leftSection={icon}
      className={classes.navLink}
    />
  );
};

const TopMenu = ({ burger }: { burger?: React.ReactElement }) => {
  const { openMenu } = useCommandMenu();
  return (
    <AppShell.Header>
      <div className={classes.inner}>
        <Group wrap="nowrap" h="100%" px="md">
          {burger ? burger : null}
          <Link to={URLS.HOME} className={classes.brand}>
            <LynxLogo />
            <span className={classes.wordmark}>Lynx</span>
          </Link>
        </Group>
        <Group h="100%" px="md">
          <UnstyledButton
            className={classes.search}
            onClick={openMenu}
            aria-label="Search Lynx"
          >
            <IconSearch size={px("1rem")} stroke={1.75} />
            <span className={classes.searchLabel}>Search Lynx</span>
            <Group gap={2} className={classes.searchKbd}>
              <Kbd size="xs">⌘</Kbd>
              <Kbd size="xs">K</Kbd>
            </Group>
          </UnstyledButton>
        </Group>
      </div>
    </AppShell.Header>
  );
};

export const FullBleedLynxShell = ({
  children,
}: LynxShellProps & { title?: string }) => {
  const pinned = useHeadroom({ fixedAt: 120 });
  return (
    <AppShell header={{ height: 60, collapsed: !pinned, offset: false }}>
      <TopMenu />
      <AppShell.Main pt={`calc(${rem(60)}`}>{children}</AppShell.Main>
    </AppShell>
  );
};

const LynxShell = ({ children }: LynxShellProps) => {
  const { user, logout } = usePocketBase();
  const [mobileOpened, { toggle: toggleMobile }] = useDisclosure();
  const [desktopOpened, { toggle: toggleDesktop }] = useDisclosure(true);
  const location = useLocation();

  return (
    <AppShell
      header={{ height: 60 }}
      navbar={{
        width: 220,
        breakpoint: "sm",
        collapsed: { mobile: !mobileOpened, desktop: !desktopOpened },
      }}
      padding={{ base: "md", sm: "xl" }}
    >
      <TopMenu
        burger={
          <>
            <Burger
              opened={mobileOpened}
              onClick={toggleMobile}
              hiddenFrom="sm"
              size="sm"
            />
            <Burger
              opened={desktopOpened}
              onClick={toggleDesktop}
              visibleFrom="sm"
              size="sm"
            />
          </>
        }
      />
      <AppShell.Navbar p="md">
        <AppShell.Section grow>
          <div className={classes.navSectionLabel}>Library</div>
          {links.map((item) => (
            <NavLink
              key={item.label}
              component={Link}
              to={item.link}
              label={item.label}
              leftSection={<item.icon size={20} stroke={1.5} />}
              active={location.pathname === item.link}
              className={classes.navLink}
            />
          ))}
        </AppShell.Section>
        <AppShell.Section>
          <ColorSchemeToggle />
          <NavLink
            component={Link}
            to={URLS.SETTINGS}
            label={user?.username}
            className={classes.navLink}
            leftSection={
              <Avatar
                m={0}
                size={20}
                name={user?.name}
                color="initials"
                src={user?.avatar}
              />
            }
          />
          <NavLink
            onClick={logout}
            label="Logout"
            className={classes.navLink}
            leftSection={<IconLogout size={20} stroke={1.5} />}
          />
        </AppShell.Section>
      </AppShell.Navbar>
      <AppShell.Main>{children}</AppShell.Main>
    </AppShell>
  );
};
export default LynxShell;
