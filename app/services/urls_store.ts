const urls = new Map<string, string>()

export const addUrl = (code: string, origineUrl: string): void => {
  urls.set(code, origineUrl)
}

export const getUrl = (code: string): string | undefined => {
  return urls.get(code)
}

export const getAllUrls = (): Map<string, string> => {
  return urls
}
