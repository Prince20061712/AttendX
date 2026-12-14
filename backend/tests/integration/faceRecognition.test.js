const FaceRecognitionService = require('../../utils/faceRecognition');

const makeDescriptor = offset => Array.from(
  { length: 128 },
  (_, index) => Math.sin(index * 0.17 + offset) * 0.12
);

describe('Face descriptor validation and matching', () => {
  it('accepts finite, non-degenerate 128-value descriptors', () => {
    expect(FaceRecognitionService.validateFaceData(makeDescriptor(0)).valid).toBe(true);
  });

  it.each([
    ['wrong length', makeDescriptor(0).slice(1)],
    ['non-finite values', makeDescriptor(0).map((value, index) => index === 12 ? NaN : value)],
    ['all-zero vectors', Array(128).fill(0)],
    ['constant vectors', Array(128).fill(0.25)]
  ])('rejects %s', (_description, descriptor) => {
    expect(FaceRecognitionService.validateFaceData(descriptor).valid).toBe(false);
  });

  it('uses Euclidean distance to distinguish a match from another face', async () => {
    const enrolled = makeDescriptor(0);
    const matching = enrolled.map(value => value + 0.01);
    const different = makeDescriptor(2.2);

    await expect(FaceRecognitionService.compareFaces(matching, enrolled, { enableLogging: false }))
      .resolves.toMatchObject({ success: true, match: true });
    await expect(FaceRecognitionService.compareFaces(different, enrolled, { enableLogging: false }))
      .resolves.toMatchObject({ success: true, match: false });
  });

  it('does not infer descriptors from arbitrary image input', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(FaceRecognitionService.extractFaceDescriptor({ image: 'data:image/jpeg;base64,...' }, { enableLogging: false }))
      .rejects.toThrow('Face descriptor must be an array');
    errorSpy.mockRestore();
  });
});
