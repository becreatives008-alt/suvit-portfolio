// A visible "Delete" button under a field: clears the text, removes the picture or the extra card/image.
import {Button, Flex, Stack} from '@sanity/ui'
import {TrashIcon} from '@sanity/icons/Trash'
import {unset} from 'sanity'

export function WithDelete(props: any) {
  const v = props.value
  const filled = v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0) && !(typeof v === 'object' && !Array.isArray(v) && !v.asset && !v._ref && Object.keys(v).filter((k) => !k.startsWith('_')).length === 0)
  return (
    <Stack space={2}>
      {props.renderDefault(props)}
      {filled && !props.readOnly && (
        <Flex justify="flex-end">
          <Button mode="ghost" tone="critical" icon={TrashIcon} text="Delete" fontSize={1} padding={2} onClick={() => props.onChange(unset())} />
        </Flex>
      )}
    </Stack>
  )
}
