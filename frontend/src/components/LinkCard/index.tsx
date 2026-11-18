import {
  ActionIcon,
  Card,
  Checkbox,
  Menu,
  rem,
  Skeleton,
  Text,
  Tooltip,
  UnstyledButton,
} from "@mantine/core";
import type FeedLink from "@/types/FeedLink";
import cx from "clsx";
import classes from "./LinkCard.module.css";
import cardClasses from "@/components/SharedCSS/ArticleCard.module.css";
import dropdownClasses from "@/components/SharedCSS/DropdownIcon.module.css";
import URLS from "@/lib/urls";
import {
  IconArchive,
  IconBlockquote,
  IconCheckbox,
  IconCircle,
  IconCircleCheck,
  IconDots,
  IconFileDownload,
  IconFileTextAi,
  IconPencil,
  IconStar,
  IconStarFilled,
  IconTrash,
  IconTags,
} from "@tabler/icons-react";
import { Link } from "react-router-dom";
import { usePocketBase } from "@/hooks/usePocketBase";
import { notifications } from "@mantine/notifications";
import { useDisclosure } from "@mantine/hooks";
import LinkTagsDisplay from "@/components/LinkTagsDisplay";
import { GenericLynxMutator } from "@/types/Mutations";
import { useInvalidateLinksFeed } from "@/hooks/useLinksFeedQuery";
import { useMutation } from "@tanstack/react-query";
import Thumbnail from "./Thumbnail";
import DrawerDialog from "@/components/DrawerDialog";
import TagsEditor from "@/components/TagsEditor";
import { formatShortDate } from "@/utils/formatDate";

interface Props {
  link: FeedLink;
  linkMutator: GenericLynxMutator<FeedLink>;
  selectionModeEnabled?: boolean;
  isSelected?: boolean;
  onToggleSelect?: (id: string) => void;
}

const Dateline = ({ link }: { link: FeedLink }) => {
  const formattedDate = formatShortDate(link.article_date);
  return (
    <div className={cardClasses.dateline}>
      <span className={cardClasses.source}>
        {link.feed ? (
          <Link to={URLS.FEED_ITEMS(link.feed.id)} className={classes.feedLink}>
            {link.feed.name}
          </Link>
        ) : (
          link.hostname
        )}
      </span>
      {formattedDate ? (
        <span className={cardClasses.date}>{formattedDate}</span>
      ) : null}
    </div>
  );
};

const ReadStatus = ({
  link,
  handleToggleUnread,
}: {
  link: FeedLink;
  handleToggleUnread: () => void;
}) => {
  const isUnread = link.last_viewed_at === null;
  const progress = link.reading_progress
    ? Math.round(link.reading_progress * 100)
    : 0;
  let label = isUnread ? "Unread" : "Read";
  if (!isUnread && progress > 0 && progress < 98) {
    label = `${progress}% read`;
  }
  return (
    <div className={classes.status}>
      <Tooltip label={isUnread ? "Mark as read" : "Mark as unread"}>
        <UnstyledButton
          className={classes.statusToggle}
          data-unread={isUnread || undefined}
          onClick={handleToggleUnread}
          title={isUnread ? "Mark as Read" : "Mark as Unread"}
        >
          <span className={classes.statusDot} />
          {label}
        </UnstyledButton>
      </Tooltip>
      {link.read_time_display ? (
        <span className={classes.readTime}>{link.read_time_display}</span>
      ) : null}
    </div>
  );
};

const LinkCard = ({
  link,
  linkMutator,
  selectionModeEnabled = false,
  isSelected = false,
  onToggleSelect,
}: Props) => {
  const { pb } = usePocketBase();
  const invalidateLinksFeed = useInvalidateLinksFeed();
  const [isTagsEditOpen, { open: openTagsEdit, close: closeTagsEdit }] =
    useDisclosure(false);
  const [isSummaryOpen, { open: openSummary, close: closeSummary }] =
    useDisclosure(false);

  const isUnread = link.last_viewed_at === null;
  const handleToggleUnread = async () => {
    linkMutator.mutate({
      id: link.id,
      updates: {
        last_viewed_at: isUnread ? new Date().toISOString() : null,
      },
      options: {
        onSuccessMessage: `Marked as ${isUnread ? "read" : "unread"}`,
        onErrorMessage: "Failed to update link status",
      },
    });
  };
  const isStarred = link.starred_at !== null;
  const handleToggleStarred = async () => {
    linkMutator.mutate({
      id: link.id,
      updates: {
        starred_at: isStarred ? null : new Date().toISOString(),
      },
      options: {
        onSuccessMessage: `${isStarred ? "Removed from" : "Added to"} favorites`,
        onErrorMessage: "Failed to update favorite status",
      },
    });
  };
  const deleteMutator = useMutation({
    mutationFn: async () => {
      await pb.collection("links").delete(link.id);
    },
    onSuccess: async () => {
      notifications.show({
        title: "Link deleted",
        message: "The link has been removed from your library",
      });
      await invalidateLinksFeed();
    },
    onError: (error) => {
      console.error("Error deleting link:", error);
      notifications.show({
        title: "Error",
        message: "Failed to delete link",
        color: "red",
      });
    },
  });

  const handleCreateArchive = async () => {
    try {
      await pb.send(`/lynx/link/${link.id}/create_archive`, {
        method: "POST",
      });
      notifications.show({
        message: "Attempting to create archive...",
      });
    } catch (error) {
      console.error("Error creating archive:", error);
      notifications.show({
        title: "Error",
        message: "Failed to create archive",
        color: "red",
      });
    }
  };

  const hasManualTags = link.tags && link.tags.length > 0;
  const manualTagIds = new Set(link.tags.map((tag) => tag.id));
  const hasUniqueSuggestedTags =
    link.suggested_tags &&
    link.suggested_tags.filter((tag) => !manualTagIds.has(tag.id)).length > 0;
  const shouldDisplayTags = hasManualTags || hasUniqueSuggestedTags;
  // The progress rule marks unfinished reading; a finished article needs none.
  const progress = link.reading_progress || 0;
  const showProgressRule = progress > 0 && !(!isUnread && progress >= 0.98);

  return (
    <>
      <Card
        withBorder
        padding="lg"
        className={cx(cardClasses.card, classes.card)}
        data-selected={isSelected || undefined}
      >
        <div className={classes.top}>
          {selectionModeEnabled ? (
            <Checkbox
              size="xs"
              checked={isSelected}
              onChange={() => onToggleSelect?.(link.id)}
              onClick={(e) => e.stopPropagation()}
              aria-label="Select link"
            />
          ) : null}
          <Dateline link={link} />
        </div>

        <div className={classes.body}>
          <div className={classes.text}>
            <Text
              className={cx(cardClasses.title, cardClasses.clamp)}
              component="a"
              href={URLS.LINK_VIEWER(link.id)}
            >
              {link.title}
            </Text>
            {link.excerpt ? (
              <Text
                className={cx(cardClasses.excerpt, cardClasses.clamp)}
                component="a"
                href={URLS.LINK_VIEWER(link.id)}
              >
                {link.excerpt}
              </Text>
            ) : null}
          </div>
          {link.header_image_url ? (
            <a href={URLS.LINK_VIEWER(link.id)} tabIndex={-1}>
              <Thumbnail src={link.header_image_url} />
            </a>
          ) : null}
        </div>

        {shouldDisplayTags ? (
          <div className={classes.tags}>
            <LinkTagsDisplay link={link} size="sm" />
          </div>
        ) : null}

        <div className={cardClasses.footer}>
          <ReadStatus link={link} handleToggleUnread={handleToggleUnread} />
          <ActionIcon.Group className={classes.actions}>
            <Tooltip
              label={isStarred ? "Remove from favorites" : "Add to favorites"}
            >
              <ActionIcon
                size="md"
                onClick={handleToggleStarred}
                title={isStarred ? "Remove from favorites" : "Add to favorites"}
                data-starred={isStarred || undefined}
                className={classes.star}
              >
                {isStarred ? (
                  <IconStarFilled size={16} />
                ) : (
                  <IconStar size={16} stroke={1.5} />
                )}
              </ActionIcon>
            </Tooltip>
            {link.summary ? (
              <Tooltip label="View Summary">
                <ActionIcon
                  size="md"
                  onClick={openSummary}
                  title="View Summary"
                >
                  <IconFileTextAi size={16} stroke={1.5} />
                </ActionIcon>
              </Tooltip>
            ) : null}
            <Tooltip label="Edit Tags">
              <ActionIcon size="md" onClick={openTagsEdit} title="Edit Tags">
                <IconTags size={16} stroke={1.5} />
              </ActionIcon>
            </Tooltip>
            <Menu zIndex={50} position="bottom-end">
              <Menu.Target>
                <ActionIcon size="md" aria-label="More actions">
                  <IconDots size={16} stroke={1.5} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>Link</Menu.Label>
                {!selectionModeEnabled && (
                  <Menu.Item
                    onClick={() => {
                      onToggleSelect?.(link.id);
                    }}
                    leftSection={
                      <IconCheckbox className={dropdownClasses.dropdownIcon} />
                    }
                  >
                    Select
                  </Menu.Item>
                )}
                <Menu.Item
                  leftSection={
                    <IconPencil className={dropdownClasses.dropdownIcon} />
                  }
                  component="a"
                  href={URLS.EDIT_LINK(link.id)}
                >
                  Edit Link
                </Menu.Item>
                <Menu.Item
                  leftSection={
                    <IconTags className={dropdownClasses.dropdownIcon} />
                  }
                  onClick={openTagsEdit}
                >
                  Tags
                </Menu.Item>
                <Menu.Item
                  leftSection={
                    <IconBlockquote className={dropdownClasses.dropdownIcon} />
                  }
                  component={Link}
                  to={URLS.HIGHLIGHTS_WITH_LINK_SEARCH(link.id)}
                >
                  View Highlights
                </Menu.Item>
                <Menu.Item
                  onClick={handleToggleUnread}
                  leftSection={
                    isUnread ? (
                      <IconCircleCheck
                        className={dropdownClasses.dropdownIcon}
                      />
                    ) : (
                      <IconCircle className={dropdownClasses.dropdownIcon} />
                    )
                  }
                >
                  {isUnread ? "Mark as Read" : "Mark as Unread"}
                </Menu.Item>
                {link.archive ? (
                  <Menu.Item
                    leftSection={
                      <IconArchive className={dropdownClasses.dropdownIcon} />
                    }
                    component="a"
                    href={URLS.LINK_ARCHIVE(link.id)}
                  >
                    View Archive
                  </Menu.Item>
                ) : (
                  <Menu.Item
                    onClick={handleCreateArchive}
                    leftSection={
                      <IconFileDownload
                        className={dropdownClasses.dropdownIcon}
                      />
                    }
                  >
                    Create Archive
                  </Menu.Item>
                )}
                <Menu.Label>Danger Zone</Menu.Label>
                <Menu.Item
                  onClick={() => deleteMutator.mutate()}
                  leftSection={
                    <IconTrash className={dropdownClasses.dropdownIcon} />
                  }
                  color="red"
                >
                  Delete
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          </ActionIcon.Group>
        </div>
        {showProgressRule ? (
          <div
            className={classes.progress}
            style={{ width: `${Math.min(progress, 1) * 100}%` }}
            aria-hidden
          />
        ) : null}
      </Card>
      <DrawerDialog
        title="Edit Tags"
        open={isTagsEditOpen}
        onClose={closeTagsEdit}
      >
        <TagsEditor
          link={link}
          linkMutator={linkMutator}
          afterSave={closeTagsEdit}
        />
      </DrawerDialog>
      <DrawerDialog
        title={`Summary for ${link.title}`}
        open={isSummaryOpen}
        onClose={closeSummary}
      >
        <pre className={classes.summaryPre}>{link.summary}</pre>
      </DrawerDialog>
    </>
  );
};

export const LinkCardSkeleton = () => {
  return (
    <Card
      withBorder
      padding="lg"
      className={cx(cardClasses.card, classes.card)}
    >
      <div className={classes.skeletons}>
        <Skeleton width="40%" height={rem("0.75rem")} />
        <Skeleton width="85%" height={rem("1.375rem")} />
        <Skeleton width="95%" height={rem("0.875rem")} />
        <Skeleton width="70%" height={rem("0.875rem")} />
      </div>
    </Card>
  );
};

export default LinkCard;
