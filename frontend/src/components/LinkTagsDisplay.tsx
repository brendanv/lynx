import { Badge, Group, Button } from "@mantine/core";
import { IconPencil } from "@tabler/icons-react";
import classes from "./LinkTagsDisplay.module.css";
import { useDisclosure } from "@mantine/hooks";
import DrawerDialog from "@/components/DrawerDialog";
import TagsEditor from "@/components/TagsEditor";
import { GenericLynxMutator } from "@/types/Mutations";
import Tag from "@/types/Tag";

interface Taggable {
  id: string;
  tags: Tag[];
  suggested_tags?: Tag[];
}

interface Props {
  link: Taggable;
  linkMutator?: GenericLynxMutator<Taggable>;
  size: "xs" | "sm" | "md" | "lg" | "xl";
}

const LinkTagsDisplay = ({ link, linkMutator, size }: Props) => {
  const [isEditOpen, { open: openEdit, close: closeEdit }] =
    useDisclosure(false);
  const editLabel = link.tags.length === 0 ? "Add Tags" : "Edit Tags";

  const manualTagIds = new Set(link.tags.map((tag) => tag.id));
  const uniqueSuggestedTags =
    link.suggested_tags?.filter((tag) => !manualTagIds.has(tag.id)) || [];

  return (
    <Group gap={6}>
      {link.tags.map((tag) => (
        <Badge
          key={tag.id}
          size={size}
          variant="light"
          color="gray"
          classNames={{ root: classes.tag, label: classes.tagLabel }}
        >
          {tag.name}
        </Badge>
      ))}
      {uniqueSuggestedTags.map((tag) => (
        <Badge
          key={`suggested-${tag.id}`}
          size={size}
          variant="outline"
          color="gray"
          classNames={{
            root: classes.suggested,
            label: classes.suggestedLabel,
          }}
          title="Suggested tag"
        >
          {tag.name}
        </Badge>
      ))}
      {linkMutator ? (
        <>
          <Button
            size="compact-xs"
            variant="subtle"
            color="gray"
            leftSection={<IconPencil size={12} stroke={1.75} />}
            onClick={openEdit}
            className={classes.edit}
          >
            {editLabel}
          </Button>
          <DrawerDialog title={editLabel} open={isEditOpen} onClose={closeEdit}>
            <TagsEditor
              link={link}
              linkMutator={linkMutator}
              afterSave={closeEdit}
            />
          </DrawerDialog>
        </>
      ) : null}
    </Group>
  );
};

export default LinkTagsDisplay;
