import React, { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { usePocketBase } from "@/hooks/usePocketBase";
import {
  Anchor,
  Card,
  Text,
  Button,
  Loader,
  Alert,
  Pagination,
  Title,
  Container,
} from "@mantine/core";
import { IconArrowRight, IconBookmarkPlus } from "@tabler/icons-react";
import cardClasses from "@/components/SharedCSS/ArticleCard.module.css";
import { formatShortDate } from "@/utils/formatDate";
import { usePageTitle } from "@/hooks/usePageTitle";
import URLS from "@/lib/urls";
import parseNewLink from "@/utils/parseNewLink";
import LynxShell from "@/pages/LynxShell";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Feed from "@/types/Feed";
import { notifications } from "@mantine/notifications";
import { useInvalidateLinksFeed } from "@/hooks/useLinksFeedQuery";
import LynxGrid from "@/components/LynxGrid";
import cx from "clsx";
import classes from "./FeedItems.module.css";

type FeedItem = {
  id: string;
  title: string;
  pub_date: string;
  description: string;
  url: string;
  saved_as_link: string | null;
};

const ITEMS_PER_PAGE = 12;

const hostnameOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
};

const FeedItems: React.FC = () => {
  const { id: feedId } = useParams<{ id: string }>();
  const { pb, user } = usePocketBase();
  const [page, setPage] = useState(1);
  const [savingItems, setSavingItems] = useState<{ [key: string]: boolean }>(
    {},
  );
  const queryClient = useQueryClient();
  const invalidateLinksFeed = useInvalidateLinksFeed();

  const feedItemQuery = useQuery({
    queryKey: ["feedItems", user?.id || "", { feedId, page }],
    queryFn: async ({
      queryKey,
    }: {
      queryKey: ["feedItems", string | null, { feedId?: string; page: number }];
    }) => {
      const [_1, _2, { feedId, page }] = queryKey;
      if (!feedId) {
        return {
          page,
          perPage: ITEMS_PER_PAGE,
          totalItems: 0,
          totalPages: 1,
          items: [],
        };
      }
      return await pb
        .collection("feed_items")
        .getList<FeedItem>(page, ITEMS_PER_PAGE, {
          filter: pb.filter("feed={:feedId}", { feedId }),
          sort: "-pub_date",
        });
    },
    staleTime: 60 * 1000,
    enabled: !!user && !!feedId,
  });

  const feedQuery = useQuery({
    queryKey: ["feed", user?.id || "", feedId],
    queryFn: async ({
      queryKey,
    }: {
      queryKey: ["feed", string | null, string | undefined];
    }) => {
      const [_1, _2, feedIdForQuery] = queryKey;
      if (!feedIdForQuery) {
        return null as Feed | null;
      }
      return await pb.collection<Feed>("feeds").getOne(feedIdForQuery);
    },
    staleTime: 60 * 1000,
    enabled: !!user && !!feedId,
  });

  usePageTitle(feedQuery.data?.name || "");

  const saveToLibraryMutation = useMutation({
    mutationFn: async ({ item }: { item: FeedItem }) => {
      setSavingItems((prev) => ({ ...prev, [item.id]: true }));
      return await parseNewLink(item.url, pb, item.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["feedItems", user?.id, { feedId, page }],
      });
      invalidateLinksFeed();
    },
    onError: (error) => {
      console.log(error);
      notifications.show({
        message: "Failed to save feed item.",
        color: "red",
      });
    },
    onSettled: (_data, _error, variables, _context) => {
      setSavingItems((prev) => ({ ...prev, [variables.item.id]: false }));
    },
  });

  if (feedItemQuery.isError) {
    return (
      <LynxShell>
        <Container size="xl">
          <Title order={2} mb="md">
            Feed: {feedQuery.data?.name}
          </Title>
          {feedItemQuery.isError && (
            <Alert color="red" mb="md" title="Error">
              {String(feedItemQuery.error)}
            </Alert>
          )}
        </Container>
      </LynxShell>
    );
  } else if (feedItemQuery.isPending) {
    return (
      <LynxShell>
        <Container size="xl">
          <Title order={2} mb="md">
            Feed: {feedQuery.data?.name}
          </Title>
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              height: "64px",
            }}
          >
            <Loader size="xl" />
          </div>
        </Container>
      </LynxShell>
    );
  }

  return (
    <LynxShell>
      <Container size="xl">
        <Title order={2} mb="md">
          Feed: {feedQuery.data?.name}
        </Title>
        <LynxGrid>
          {feedItemQuery.data.items.map((item) => {
            const source = hostnameOf(item.url) || feedQuery.data?.name;
            const date = formatShortDate(item.pub_date);
            const isSaving = !!savingItems[item.id];
            return (
              <Card
                key={item.id}
                withBorder
                padding="lg"
                className={cardClasses.card}
              >
                <div className={cardClasses.dateline}>
                  {source ? (
                    <span className={cardClasses.source}>{source}</span>
                  ) : null}
                  {date ? (
                    <span className={cardClasses.date}>{date}</span>
                  ) : null}
                </div>
                <Text
                  component="a"
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className={cx(cardClasses.title, cardClasses.clamp)}
                >
                  {item.title}
                </Text>
                {item.description ? (
                  <Text className={cardClasses.excerpt} lineClamp={3}>
                    {item.description}
                  </Text>
                ) : null}
                <div className={cx(cardClasses.footer, classes.footer)}>
                  {item.saved_as_link ? (
                    <Anchor
                      component={Link}
                      to={URLS.LINK_VIEWER(item.saved_as_link)}
                      className={classes.inLibrary}
                    >
                      View in library
                      <IconArrowRight size={12} stroke={2} />
                    </Anchor>
                  ) : (
                    <Button
                      size="compact-sm"
                      variant="default"
                      leftSection={<IconBookmarkPlus size={14} stroke={1.75} />}
                      onClick={() => saveToLibraryMutation.mutate({ item })}
                      disabled={isSaving}
                      loading={isSaving}
                    >
                      Save to library
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </LynxGrid>
        {feedItemQuery.data.totalPages > 1 && (
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              marginTop: "2rem",
            }}
          >
            <Pagination
              total={feedItemQuery.data.totalPages}
              value={feedItemQuery.data.page}
              onChange={setPage}
            />
          </div>
        )}
      </Container>
    </LynxShell>
  );
};

export default FeedItems;
