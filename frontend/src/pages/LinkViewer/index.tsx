import React, { useEffect, useState, useRef, useCallback } from "react";
import { useDisclosure, useWindowScroll } from "@mantine/hooks";
import { useParams } from "react-router-dom";
import {
  ActionIcon,
  Affix,
  Anchor,
  Container,
  Text,
  Title,
  Transition,
  TypographyStylesProvider,
  Skeleton,
  Alert,
  Button,
  UnstyledButton,
} from "@mantine/core";
import {
  IconAlertCircle,
  IconArrowUp,
  IconArrowUpRight,
  IconFileTextAi,
  IconHighlight,
} from "@tabler/icons-react";
import { FullBleedLynxShell } from "@/pages/LynxShell";
import useLinkViewerQuery, {
  LinkView,
  useLinkViewerMutation,
} from "@/hooks/useLinkViewerQuery";
import { usePageTitle } from "@/hooks/usePageTitle";
import { nprogress, NavigationProgress } from "@mantine/nprogress";
import { usePocketBase } from "@/hooks/usePocketBase";
import classes from "./LinkViewer.module.css";
import LinkTagsDisplay from "@/components/LinkTagsDisplay";
import { Rangee } from "rangee";
import useCreateHighlightMutation from "@/hooks/useCreateHighlightMutation";
import DrawerDialog from "@/components/DrawerDialog";
const rangee = new Rangee({ document });

/** Measure for long-form text: roughly 70 characters per line. */
const READING_WIDTH = 720;

const LinkViewer = () => {
  const { id } = useParams();

  if (id === undefined) {
    return <FullBleedLynxShell>error</FullBleedLynxShell>;
  }

  const linkQuery = useLinkViewerQuery(id, true);
  usePageTitle(linkQuery.data?.title || "View Link");

  if (linkQuery.isPending) {
    return (
      <FullBleedLynxShell>
        <LoadingView />
      </FullBleedLynxShell>
    );
  }

  if (linkQuery.isError) {
    return (
      <FullBleedLynxShell>
        <ErrorView error={linkQuery.error} />
      </FullBleedLynxShell>
    );
  }

  return <ArticleView linkView={linkQuery.data} />;
};

const ArticleHeader: React.FC<{
  linkView: LinkView;
}> = ({ linkView }) => {
  const [isSummaryOpen, { open: openSummary, close: closeSummary }] =
    useDisclosure(false);
  const linkMutation = useLinkViewerMutation();
  const formattedDate = linkView.article_date?.toLocaleDateString("en-US", {
    year: "numeric" as const,
    month: "long" as const,
    day: "numeric" as const,
  });
  const bylineItems = [
    linkView.author ? (
      <span key="author" className={classes.author}>
        {linkView.author}
      </span>
    ) : null,
    formattedDate ? <span key="date">{formattedDate}</span> : null,
    linkView.read_time_display ? (
      <span key="read">{linkView.read_time_display} read</span>
    ) : null,
  ].filter(Boolean);

  return (
    <header className={classes.header}>
      <Container size={READING_WIDTH} px="lg">
        {linkView.cleaned_url ? (
          <Anchor
            className={classes.kicker}
            href={linkView.cleaned_url}
            target="_blank"
            rel="noreferrer"
            underline="never"
          >
            {linkView.hostname}
            <IconArrowUpRight size={12} stroke={2} />
          </Anchor>
        ) : null}
        <Title order={1} className={classes.title}>
          {linkView.title}
        </Title>
        {linkView.excerpt ? (
          <Text className={classes.dek}>{linkView.excerpt}</Text>
        ) : null}
        {bylineItems.length > 0 ? (
          <div className={classes.byline}>
            <div className={classes.bylineItems}>{bylineItems}</div>
          </div>
        ) : null}
        <div className={classes.tags}>
          <LinkTagsDisplay
            size="sm"
            link={linkView}
            linkMutator={linkMutation}
          />
          {linkView.summary ? (
            <UnstyledButton
              className={classes.summaryButton}
              onClick={openSummary}
            >
              <IconFileTextAi size={14} stroke={1.75} />
              Summary
            </UnstyledButton>
          ) : null}
        </div>
        <DrawerDialog
          title={`Summary for ${linkView.title}`}
          open={isSummaryOpen}
          onClose={closeSummary}
        >
          <pre className={classes.summaryPre}>{linkView.summary}</pre>
        </DrawerDialog>
      </Container>
      {linkView.header_image_url ? (
        <Container size={READING_WIDTH + 160} px={0}>
          <figure className={classes.figure}>
            <img src={linkView.header_image_url} alt="" />
          </figure>
        </Container>
      ) : (
        <Container size={READING_WIDTH} px="lg">
          <hr className={classes.rule} />
        </Container>
      )}
    </header>
  );
};

const ArticleView = ({ linkView }: { linkView: LinkView }) => {
  const [progress, setProgress] = useState(linkView.reading_progress || 0);
  const [lastSentProgress, setLastSentProgress] = useState(
    linkView.reading_progress || 0,
  );
  const linkMutation = useLinkViewerMutation();
  const [scroll, scrollTo] = useWindowScroll();
  const [selection, setSelection] = useState<Range | null>(null);
  const createHighlightMutation = useCreateHighlightMutation();

  const { pb } = usePocketBase();
  const handleScroll = useCallback(() => {
    const scrollTop = window.scrollY;
    const scrollHeight =
      document.documentElement.scrollHeight -
      document.documentElement.clientHeight;
    const newProgress = scrollTop / scrollHeight;
    setProgress(newProgress);
    nprogress.set(newProgress * 100.0);
  }, [setProgress]);

  // Hacky use of refs to be able to access the current state without
  // creating a new updateReadingProgress callback. If we use the
  // state values directly we need to include them in the deps array,
  // which ultimately causes us to reset our interval every time the
  // state changes...
  const progressRef = useRef(progress);
  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);
  const lastSentRef = useRef(lastSentProgress);
  useEffect(() => {
    lastSentRef.current = lastSentProgress;
  }, [lastSentProgress]);

  const updateReadingProgress = useCallback(async () => {
    if (Math.abs(progressRef.current - lastSentRef.current) > 0.01) {
      linkMutation.mutate({
        id: linkView.id,
        updates: {
          reading_progress: progressRef.current,
        },
        options: {
          afterSuccess: () => {
            setLastSentProgress(progressRef.current);
          },
        },
      });
    }
  }, [pb, linkView.id]);

  useEffect(() => {
    if (linkView.reading_progress) {
      const scrollHeight =
        document.documentElement.scrollHeight -
        document.documentElement.clientHeight;
      const scrollPosition = scrollHeight * linkView.reading_progress;
      window.scrollTo(0, scrollPosition);
    }
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, [linkView.reading_progress, handleScroll]);

  useEffect(() => {
    const interval = setInterval(updateReadingProgress, 10000);
    return () => {
      clearInterval(interval);
      updateReadingProgress();
    };
  }, [updateReadingProgress]);

  const handleSelection = () => {
    const selObj = window.getSelection();
    if (selObj && !selObj.isCollapsed) {
      setSelection(selObj.getRangeAt(0));
    } else {
      setSelection(null);
    }
  };

  const saveHighlight = () => {
    if (selection) {
      const serialized = rangee.serializeAtomic(selection);
      createHighlightMutation.mutate({
        link: linkView,
        serializedRange: serialized,
        highlightedText: selection.toString(),
      });
    }
  };

  useEffect(() => {
    if (typeof CSS !== "undefined" && CSS.highlights) {
      CSS.highlights.clear();
      CSS.highlights.set(
        "article-highlights",
        new Highlight(
          ...linkView.highlights
            .map((h) => rangee.deserializeAtomic(h.serialized_range))
            .flat(),
        ),
      );
    }
  }, [linkView.highlights]);

  return (
    <FullBleedLynxShell>
      <NavigationProgress />
      <ArticleHeader linkView={linkView} />
      <Container size={READING_WIDTH} px="lg" pb={96}>
        <TypographyStylesProvider className={classes.prose}>
          <div
            className={classes.articleContent}
            dangerouslySetInnerHTML={{ __html: linkView.article_html || "" }}
            onMouseUp={handleSelection}
            onTouchEnd={handleSelection}
          />
        </TypographyStylesProvider>
      </Container>
      {selection && (
        <Affix position={{ bottom: 20, right: 20 }}>
          <Button
            onClick={saveHighlight}
            leftSection={<IconHighlight size={16} />}
            color="dark"
            className={classes.saveHighlight}
          >
            Save Highlight
          </Button>
        </Affix>
      )}
      <Affix position={{ bottom: 20, right: selection ? 180 : 20 }}>
        <Transition transition="slide-up" mounted={scroll.y > 0}>
          {(transitionStyles) => (
            <ActionIcon
              radius="xl"
              size="lg"
              variant="default"
              onClick={() => scrollTo({ y: 0 })}
              style={transitionStyles}
              aria-label="Scroll to top"
            >
              <IconArrowUp style={{ width: "70% ", height: "70%" }} />
            </ActionIcon>
          )}
        </Transition>
      </Affix>
    </FullBleedLynxShell>
  );
};

const LoadingView: React.FC = () => (
  <Container size={READING_WIDTH} px="lg" pt={64}>
    <Skeleton height={14} width="30%" mb="lg" />
    <Skeleton height={50} mb="sm" />
    <Skeleton height={20} mb="sm" />
    <Skeleton height={20} mb="sm" />
    <Skeleton height={20} mb="xl" />
    <Skeleton height={400} />
  </Container>
);

const ErrorView: React.FC<{ error: Error }> = ({ error }) => (
  <Container size={READING_WIDTH} px="lg" pt={64}>
    <Alert icon={<IconAlertCircle size={16} />} title="Error" color="red">
      {error.message}
    </Alert>
  </Container>
);

export default LinkViewer;
