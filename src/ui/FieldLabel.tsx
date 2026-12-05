import { Text } from 'react-native';

interface FieldLabelProps {
  children: React.ReactNode;
  required?: boolean;
}

export function FieldLabel({ children, required = false }: FieldLabelProps) {
  return (
    <Text className="text-body-sm text-text-secondary mb-sm">
      {children}{required ? ' *' : ''}
    </Text>
  );
}